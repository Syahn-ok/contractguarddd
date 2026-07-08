const { Resend } = require('resend');

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'ContractGuard <alerts@contractguard.app>';
const DASHBOARD_URL = process.env.FRONTEND_DASHBOARD_URL || 'http://localhost:5173/dashboard';

const RISK_COLORS = {
  Low: '#10b981', // emerald-500
  Medium: '#f59e0b', // amber-500
  High: '#ef4444', // red-500
};

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildTopRisksHtml(flaggedRisks = []) {
  const severityRank = { High: 0, Medium: 1, Low: 2 };
  const top3 = [...flaggedRisks]
    .sort((a, b) => (severityRank[a.severity] ?? 3) - (severityRank[b.severity] ?? 3))
    .slice(0, 3);

  if (top3.length === 0) {
    return '<li style="color:#94a3b8;">No significant risks were flagged. Nice and clean!</li>';
  }

  return top3
    .map((risk) => {
      const color = RISK_COLORS[risk.severity] || RISK_COLORS.Medium;
      return `
        <li style="margin-bottom:14px; padding-left:12px; border-left:3px solid ${color};">
          <span style="display:inline-block; font-size:11px; font-weight:700; letter-spacing:0.04em; text-transform:uppercase; color:${color}; margin-bottom:4px;">
            ${escapeHtml(risk.severity)} &middot; ${escapeHtml(risk.category)}
          </span><br />
          <span style="color:#e2e8f0; font-size:14px; line-height:1.5;">${escapeHtml(risk.explanation)}</span>
        </li>`;
    })
    .join('');
}

/**
 * Sends the "Your ContractGuard Audit is Ready!" notification email.
 * @param {object} params
 * @param {string} params.toEmail
 * @param {string} params.contractName
 * @param {number} params.riskScore
 * @param {string} params.riskLevel
 * @param {Array}  params.flaggedRisks
 * @param {string} [params.contractId]
 */
async function sendAuditReadyEmail({ toEmail, contractName, riskScore, riskLevel, flaggedRisks, contractId }) {
  const riskColor = RISK_COLORS[riskLevel] || RISK_COLORS.Medium;
  const ctaUrl = contractId ? `${DASHBOARD_URL}?contract=${contractId}` : DASHBOARD_URL;

  const html = `
  <!DOCTYPE html>
  <html>
    <body style="margin:0; padding:0; background-color:#020617; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#020617; padding:32px 16px;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" style="max-width:560px; background:linear-gradient(180deg, rgba(30,27,75,0.6) 0%, rgba(2,6,23,0.9) 100%); border:1px solid rgba(129,140,248,0.25); border-radius:20px; overflow:hidden;">
              <tr>
                <td style="padding:32px 32px 20px 32px;">
                  <div style="font-size:13px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:#818cf8;">ContractGuard</div>
                  <h1 style="margin:10px 0 0 0; font-size:24px; line-height:1.3; color:#f8fafc;">Your ContractGuard Audit is Ready! 🛡️</h1>
                </td>
              </tr>
              <tr>
                <td style="padding:0 32px;">
                  <p style="color:#cbd5e1; font-size:15px; line-height:1.6; margin:0 0 20px 0;">
                    We finished auditing <strong style="color:#f8fafc;">${escapeHtml(contractName)}</strong>. Here's the verdict:
                  </p>
                </td>
              </tr>
              <tr>
                <td style="padding:0 32px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:rgba(15,23,42,0.7); border:1px solid rgba(148,163,184,0.15); border-radius:14px; margin-bottom:24px;">
                    <tr>
                      <td style="padding:20px; text-align:center; width:50%; border-right:1px solid rgba(148,163,184,0.15);">
                        <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:6px;">Risk Score</div>
                        <div style="font-size:32px; font-weight:800; color:#f8fafc;">${riskScore}<span style="font-size:16px; color:#64748b;">/100</span></div>
                      </td>
                      <td style="padding:20px; text-align:center; width:50%;">
                        <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:6px;">Risk Level</div>
                        <div style="font-size:20px; font-weight:800; color:${riskColor};">${escapeHtml(riskLevel)}</div>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:0 32px;">
                  <div style="font-size:13px; font-weight:700; letter-spacing:0.04em; text-transform:uppercase; color:#a5b4fc; margin-bottom:12px;">Top Flagged Risks</div>
                  <ul style="list-style:none; margin:0 0 8px 0; padding:0;">
                    ${buildTopRisksHtml(flaggedRisks)}
                  </ul>
                </td>
              </tr>
              <tr>
                <td style="padding:28px 32px 36px 32px;" align="center">
                  <a href="${ctaUrl}" style="display:inline-block; background:linear-gradient(90deg,#4f46e5,#10b981); color:#f8fafc; text-decoration:none; font-weight:700; font-size:14px; padding:14px 32px; border-radius:999px;">
                    View Full Report →
                  </a>
                </td>
              </tr>
              <tr>
                <td style="padding:0 32px 28px 32px; border-top:1px solid rgba(148,163,184,0.1);">
                  <p style="color:#64748b; font-size:12px; line-height:1.6; margin:20px 0 0 0;">
                    ContractGuard scans documents for informational purposes and does not constitute legal advice.
                    When in doubt on anything high-risk, consult a licensed attorney in your jurisdiction.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>`;

  return resend.emails.send({
    from: FROM_EMAIL,
    to: toEmail,
    subject: `Your Audit is Ready: ${contractName} (${riskLevel} Risk)`,
    html,
  });
}

module.exports = { sendAuditReadyEmail };
