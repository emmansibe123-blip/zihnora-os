export interface CertificatePayload {
  studentName: string;
  batchTag: string;
  examTitle: string;
  subject: string;
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  wrongCount: number;
  totalQuestions: number;
  durationSeconds: number;
  contentType: 'mcq' | 'cq';
  rank?: number | null;
  totalParticipants?: number;
  creatorComment?: string;
  submittedAt?: number;
  isBn: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderResultCertificateToDataUrl(payload: CertificatePayload): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background deep midnight navy gradient
  const bg = ctx.createLinearGradient(0, 0, 1200, 800);
  bg.addColorStop(0, '#071121');
  bg.addColorStop(0.55, '#0d1d36');
  bg.addColorStop(1, '#081529');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 800);

  // Subtle decorative glow orbs
  const g1 = ctx.createRadialGradient(220, 140, 20, 220, 140, 320);
  g1.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
  g1.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 600, 500);

  const g2 = ctx.createRadialGradient(980, 660, 20, 980, 660, 340);
  g2.addColorStop(0, 'rgba(232, 201, 138, 0.14)');
  g2.addColorStop(1, 'rgba(232, 201, 138, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(600, 300, 600, 500);

  // Outer Gold Ornamental Border + Inner Cyan Frame
  ctx.strokeStyle = '#e8c98a';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 28, 28, 1144, 744, 24);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 228, 237, 0.45)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 44, 44, 1112, 712, 18);
  ctx.stroke();

  // Brand Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#82e4ed';
  ctx.font = 'bold 20px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText('ZIHNORA  ·  ACADEMIC MERIT & RESULT CERTIFICATE', 600, 98);

  // Title Divider
  ctx.strokeStyle = 'rgba(232, 201, 138, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(320, 118);
  ctx.lineTo(880, 118);
  ctx.stroke();

  // Merit Rank Pill
  const hasRank = typeof payload.rank === 'number' && payload.rank > 0;
  const rankLabel = hasRank
    ? payload.isBn
      ? `🏆 মেধাক্রম #${payload.rank}${payload.totalParticipants ? ` (${payload.totalParticipants} জনের মধ্যে)` : ''}`
      : `🏆 MERIT RANK #${payload.rank}${payload.totalParticipants ? ` OF ${payload.totalParticipants}` : ''}`
    : payload.isBn
      ? '🎓 অফিশিয়াল রেজাল্ট সার্টিফিকেট'
      : '🎓 OFFICIAL RESULT CERTIFICATE';

  drawRoundedRect(ctx, 370, 140, 460, 46, 23);
  ctx.fillStyle = hasRank ? 'rgba(232, 201, 138, 0.16)' : 'rgba(126, 219, 176, 0.15)';
  ctx.fill();
  ctx.strokeStyle = hasRank ? '#e8c98a' : '#7edbb0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = hasRank ? '#e8c98a' : '#7edbb0';
  ctx.font = 'bold 20px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(rankLabel, 600, 170);

  // Presented To Subtitle
  ctx.fillStyle = '#93a3bc';
  ctx.font = '600 18px "DM Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(
    payload.isBn ? 'এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, শিক্ষার্থী' : 'This official report card is proudly awarded to',
    600,
    228
  );

  // Student Name
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(payload.studentName.slice(0, 42), 600, 282);

  // Batch & Exam Info
  ctx.fillStyle = '#82e4ed';
  ctx.font = 'bold 22px "DM Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(
    `${payload.examTitle.slice(0, 56)}  ·  ${payload.subject}`,
    600,
    326
  );

  ctx.fillStyle = '#93a3bc';
  ctx.font = '600 17px "DM Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(
    `Batch: ${payload.batchTag || 'Public'}  |  Mode: ${payload.contentType.toUpperCase()}`,
    600,
    356
  );

  // 4 Stat Cards Row
  const mm = Math.floor(payload.durationSeconds / 60);
  const ss = String(payload.durationSeconds % 60).padStart(2, '0');
  const cards = [
    {
      label: payload.isBn ? 'প্রাপ্ত নম্বর' : 'SCORE',
      val: `${payload.score} / ${payload.maxScore}`,
      color: '#e8c98a',
    },
    {
      label: payload.isBn ? 'শতকরা হার' : 'PERCENTAGE',
      val: `${payload.percentage}%`,
      color: '#7edbb0',
    },
    {
      label: payload.contentType === 'cq' ? (payload.isBn ? 'মোট প্রশ্ন' : 'QUESTIONS') : (payload.isBn ? 'সঠিক / ভুল' : 'RIGHT / WRONG'),
      val:
        payload.contentType === 'cq'
          ? `${payload.totalQuestions} CQ`
          : `✓ ${payload.correctCount}  ·  ✗ ${payload.wrongCount}`,
      color: '#82e4ed',
    },
    {
      label: payload.isBn ? 'সময় লেগেছে' : 'TIME TAKEN',
      val: `${mm}m ${ss}s`,
      color: '#83a9ff',
    },
  ];

  const cardW = 240;
  const gap = 24;
  const startX = (1200 - (cardW * 4 + gap * 3)) / 2;
  cards.forEach((c, idx) => {
    const cx = startX + idx * (cardW + gap);
    const cy = 395;
    drawRoundedRect(ctx, cx, cy, cardW, 118, 16);
    ctx.fillStyle = 'rgba(11, 20, 34, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(169, 190, 220, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#93a3bc';
    ctx.font = 'bold 15px "DM Sans", "Hind Siliguri", sans-serif';
    ctx.fillText(c.label, cx + cardW / 2, cy + 40);

    ctx.fillStyle = c.color;
    ctx.font = '800 28px "JetBrains Mono", "Hind Siliguri", sans-serif';
    ctx.fillText(c.val, cx + cardW / 2, cy + 86);
  });

  // Creator Compliment Box
  drawRoundedRect(ctx, 100, 545, 1000, 104, 16);
  ctx.fillStyle = 'rgba(130, 228, 237, 0.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 228, 237, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#82e4ed';
  ctx.font = 'bold 15px "DM Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(
    payload.isBn ? 'ক্রিয়েটর কমপ্লিমেন্ট ও মূল্যায়ন' : 'CREATOR COMPLIMENT & EVALUATION',
    600,
    576
  );

  ctx.fillStyle = '#f4f7fc';
  ctx.font = '600 21px "DM Sans", "Hind Siliguri", sans-serif';
  const commentText =
    payload.creatorComment?.trim() ||
    (payload.percentage >= 80
      ? payload.isBn
        ? 'অসাধারণ পারফরম্যান্স! এই ধারাবাহিকতা ধরে রাখো।'
        : 'Outstanding academic performance! Keep up this momentum.'
      : payload.isBn
        ? 'ভালো চেষ্টা! ভুল টপিকগুলো রিভিশন দিয়ে আরও এগিয়ে যাও।'
        : 'Solid effort! Review weak concepts to reach top rank next time.');
  ctx.fillText(`"${commentText.slice(0, 88)}"`, 600, 618);

  // Footer Signature & Issue Date
  const dateStr = new Date(payload.submittedAt || Date.now()).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#93a3bc';
  ctx.font = '600 16px "DM Sans", sans-serif';
  ctx.fillText(`Issued: ${dateStr}`, 84, 718);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8c98a';
  ctx.font = 'bold 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ZIHNORA · Verified Mentor Assessment', 1116, 704);
  ctx.fillStyle = '#93a3bc';
  ctx.font = '500 14px "DM Sans", sans-serif';
  ctx.fillText('Created by Ertisham Mottaki Mansibe', 1116, 728);

  return canvas.toDataURL('image/png');
}

export function downloadResultCertificatePng(payload: CertificatePayload) {
  const dataUrl = renderResultCertificateToDataUrl(payload);
  if (!dataUrl) return;
  const slug = payload.examTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || 'zihnora_exam';
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${slug}_result_card.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
