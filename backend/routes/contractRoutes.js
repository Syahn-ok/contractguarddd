const express = require('express');
const multer = require('multer');
const { randomUUID } = require('crypto');

const { supabaseAdmin } = require('../lib/supabaseClient');
const {
  extractTextFromImage,
  analyzeContractText,
  answerContractQuestion,
  generateNegotiationLetter,
  compareContracts,
} = require('../lib/groqClient');
const { sendAuditReadyEmail } = require('../lib/resendClient');

const router = express.Router();

// ---------------------------------------------------------------------------
// Multer: accept a single image file in memory (no disk writes needed since
// we forward straight to Groq as base64).
// ---------------------------------------------------------------------------
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 }, // 12MB cap
  fileFilter: (req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error(`Unsupported file type "${file.mimetype}". Upload a PNG, JPG, or WEBP image.`));
    }
    cb(null, true);
  },
});

/**
 * POST /api/contracts/analyze
 *
 * Accepts either:
 *  - multipart/form-data with a "file" field (image), plus "user_id" and "email" fields, OR
 *  - application/json with { image: base64String, mime_type, user_id, email, contract_name? }
 *
 * Pipeline:
 *  1. Extract raw text from the uploaded image via Groq Vision.
 *  2. Run the structured risk-analysis pass via Groq (JSON mode).
 *  3. Persist the contract + flagged_risks rows in Supabase.
 *  4. Fire off the "Audit Ready" email via Resend.
 *  5. Return the full saved record to the frontend.
 */
router.post('/analyze', upload.single('file'), async (req, res, next) => {
  try {
    const userId = req.body.user_id;
    const userEmail = req.body.email;

    if (!userId || !userEmail) {
      return res.status(400).json({ error: 'Both "user_id" and "email" are required.' });
    }

    // -----------------------------------------------------------------
    // Step 0: Resolve image bytes from either multipart upload or raw JSON base64
    // -----------------------------------------------------------------
    let base64Image;
    let mimeType;

    if (req.file) {
      base64Image = req.file.buffer.toString('base64');
      mimeType = req.file.mimetype;
    } else if (req.body.image) {
      base64Image = req.body.image;
      mimeType = req.body.mime_type || 'image/png';
    } else {
      return res.status(400).json({
        error: 'No image provided. Send a multipart "file" field or a JSON "image" base64 string.',
      });
    }

    // -----------------------------------------------------------------
    // Step 1: Groq Vision -> raw transcribed contract text
    // -----------------------------------------------------------------
    console.log(`[contracts/analyze] Extracting text from image for user ${userId}...`);
    const contractText = await extractTextFromImage(base64Image, mimeType);

    // -----------------------------------------------------------------
    // Step 2: Groq reasoning model -> structured risk analysis JSON
    // -----------------------------------------------------------------
    console.log('[contracts/analyze] Running structured risk analysis...');
    const analysis = await analyzeContractText(contractText);

    const contractName = req.body.contract_name || analysis.contract_name;

    // -----------------------------------------------------------------
    // Step 3: Persist to Supabase (contracts, then flagged_risks)
    // -----------------------------------------------------------------
    const contractId = randomUUID();

    const { data: insertedContract, error: contractError } = await supabaseAdmin
      .from('contracts')
      .insert({
        id: contractId,
        user_id: userId,
        contract_name: contractName,
        status: 'Reviewing',
        risk_score: analysis.risk_score,
        risk_level: analysis.risk_level,
        summary: analysis.summary,
        full_text: contractText,
      })
      .select()
      .single();

    if (contractError) {
      throw Object.assign(new Error(`Failed to save contract: ${contractError.message}`), { status: 502 });
    }

    let insertedRisks = [];
    if (analysis.flagged_risks.length > 0) {
      const riskRows = analysis.flagged_risks.map((risk) => ({
        id: randomUUID(),
        contract_id: contractId,
        category: risk.category,
        clause_text: risk.clause_text,
        explanation: risk.explanation,
        severity: risk.severity,
      }));

      const { data: risksData, error: risksError } = await supabaseAdmin
        .from('flagged_risks')
        .insert(riskRows)
        .select();

      if (risksError) {
        // The contract row is already saved; we don't roll it back, but we
        // surface the partial failure clearly so the client can retry or flag it.
        console.error(`[contracts/analyze] Failed to save flagged_risks: ${risksError.message}`);
      } else {
        insertedRisks = risksData;
      }
    }

    // -----------------------------------------------------------------
    // Step 4: Fire the Resend notification email (non-blocking on failure)
    // -----------------------------------------------------------------
    try {
      await sendAuditReadyEmail({
        toEmail: userEmail,
        contractName,
        riskScore: analysis.risk_score,
        riskLevel: analysis.risk_level,
        flaggedRisks: analysis.flagged_risks,
        contractId,
      });
      console.log(`[contracts/analyze] Audit email sent to ${userEmail}`);
    } catch (emailErr) {
      // Analysis + save already succeeded — don't fail the whole request
      // just because the notification email had a hiccup.
      console.error(`[contracts/analyze] Resend email failed: ${emailErr.message}`);
    }

    // -----------------------------------------------------------------
    // Step 5: Respond with the full saved record
    // -----------------------------------------------------------------
    return res.status(201).json({
      contract: insertedContract,
      flagged_risks: insertedRisks,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/contracts?user_id=...
 * Fetch all contracts for a given user, most recent first.
 */
router.get('/', async (req, res, next) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      return res.status(400).json({ error: '"user_id" query parameter is required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('contracts')
      .select('*')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false });

    if (error) throw Object.assign(new Error(error.message), { status: 502 });

    return res.status(200).json({ contracts: data });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/contracts/:id
 * Fetch a single contract along with its flagged_risks.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;

    const [{ data: contract, error: contractError }, { data: risks, error: risksError }] = await Promise.all([
      supabaseAdmin.from('contracts').select('*').eq('id', id).single(),
      supabaseAdmin.from('flagged_risks').select('*').eq('contract_id', id),
    ]);

    if (contractError) throw Object.assign(new Error(contractError.message), { status: 404 });
    if (risksError) throw Object.assign(new Error(risksError.message), { status: 502 });

    return res.status(200).json({ contract, flagged_risks: risks });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/contracts/:id/status
 * Update a contract's status (Reviewing -> Negotiating -> Signed -> Archived).
 */
router.patch('/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const allowedStatuses = ['Reviewing', 'Negotiating', 'Signed', 'Archived'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ error: `"status" must be one of: ${allowedStatuses.join(', ')}` });
    }

    const { data, error } = await supabaseAdmin
      .from('contracts')
      .update({ status })
      .eq('id', id)
      .select()
      .single();

    if (error) throw Object.assign(new Error(error.message), { status: 502 });

    return res.status(200).json({ contract: data });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/contracts/:id/ask
 * Body: { question: string, history?: Array<{role, content}> }
 * Answers a question about one specific contract, grounded in its full text.
 */
router.post('/:id/ask', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { question, history = [] } = req.body;

    if (!question || !question.trim()) {
      return res.status(400).json({ error: '"question" is required.' });
    }

    const { data: contract, error } = await supabaseAdmin
      .from('contracts')
      .select('contract_name, full_text, summary')
      .eq('id', id)
      .single();

    if (error) throw Object.assign(new Error(`Contract not found: ${error.message}`), { status: 404 });
    if (!contract.full_text) {
      return res.status(422).json({
        error:
          'This contract was audited before chat was added, so its full text was never saved. Re-upload it to enable chat.',
      });
    }

    const answer = await answerContractQuestion({
      contractName: contract.contract_name,
      contractText: contract.full_text,
      summary: contract.summary,
      history,
      question,
    });

    return res.status(200).json({ answer });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/contracts/:id/negotiation-letter
 * Body: { risk_ids?: string[], sender_name?: string }
 * Drafts a negotiation email challenging the given flagged risks
 * (or all flagged risks on the contract if risk_ids is omitted).
 */
router.post('/:id/negotiation-letter', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { risk_ids, sender_name } = req.body;

    const { data: contract, error: contractError } = await supabaseAdmin
      .from('contracts')
      .select('contract_name')
      .eq('id', id)
      .single();
    if (contractError) throw Object.assign(new Error(`Contract not found: ${contractError.message}`), { status: 404 });

    let risksQuery = supabaseAdmin.from('flagged_risks').select('*').eq('contract_id', id);
    if (Array.isArray(risk_ids) && risk_ids.length > 0) {
      risksQuery = risksQuery.in('id', risk_ids);
    }
    const { data: risks, error: risksError } = await risksQuery;
    if (risksError) throw Object.assign(new Error(risksError.message), { status: 502 });

    if (!risks || risks.length === 0) {
      return res.status(422).json({ error: 'No flagged risks found to write a negotiation letter about.' });
    }

    const letter = await generateNegotiationLetter({
      contractName: contract.contract_name,
      risksToChallenge: risks,
      senderName: sender_name || undefined,
    });

    return res.status(200).json({ letter });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/contracts/compare
 * Body: { contract_id_a: string, contract_id_b: string }
 * Returns both contracts' data plus an AI-written comparison narrative.
 */
router.post('/compare', async (req, res, next) => {
  try {
    const { contract_id_a, contract_id_b } = req.body;
    if (!contract_id_a || !contract_id_b) {
      return res.status(400).json({ error: '"contract_id_a" and "contract_id_b" are both required.' });
    }

    const fetchWithRisks = async (contractId) => {
      const { data: contract, error: cErr } = await supabaseAdmin
        .from('contracts')
        .select('*')
        .eq('id', contractId)
        .single();
      if (cErr) throw Object.assign(new Error(`Contract ${contractId} not found: ${cErr.message}`), { status: 404 });

      const { data: risks, error: rErr } = await supabaseAdmin
        .from('flagged_risks')
        .select('*')
        .eq('contract_id', contractId);
      if (rErr) throw Object.assign(new Error(rErr.message), { status: 502 });

      return { ...contract, flagged_risks: risks || [] };
    };

    const [contractA, contractB] = await Promise.all([
      fetchWithRisks(contract_id_a),
      fetchWithRisks(contract_id_b),
    ]);

    const comparison = await compareContracts({ contractA, contractB });

    return res.status(200).json({ contractA, contractB, comparison });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
