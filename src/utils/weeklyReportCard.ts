export interface WeeklyReportCardPayload {
  studentName: string;
  targetExam: string;
  batchTag: string;
  weekLabel: string;
  totalMinutes: number;
  dailyTargetMinutes: number;
  targetHitDays: number;
  streakDays: number;
  salahCompleted7d: number;
  salahTotal7d: number;
  avgExamPercent: number | null;
  examsTaken7d: number;
  xp: number;
  topSubjects: Array<{ subject: string; minutes: number }>;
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

export function renderWeeklyReportToDataUrl(payload: WeeklyReportCardPayload): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 820;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Deep Slate-Navy Academic Background
  const bg = ctx.createLinearGradient(0, 0, 1200, 820);
  bg.addColorStop(0, '#07101f');
  bg.addColorStop(0.55, '#0d1b33');
  bg.addColorStop(1, '#091526');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 820);

  // Subtle Ambient Accents
  const g1 = ctx.createRadialGradient(180, 130, 10, 180, 130, 320);
  g1.addColorStop(0, 'rgba(131, 169, 255, 0.16)');
  g1.addColorStop(1, 'rgba(131, 169, 255, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 600, 500);

  const g2 = ctx.createRadialGradient(1020, 700, 10, 1020, 700, 340);
  g2.addColorStop(0, 'rgba(126, 219, 176, 0.14)');
  g2.addColorStop(1, 'rgba(126, 219, 176, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(600, 320, 600, 500);

  // Border Frame
  ctx.strokeStyle = 'rgba(131, 169, 255, 0.45)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 28, 28, 1144, 764, 24);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(232, 201, 138, 0.28)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 44, 44, 1112, 732, 18);
  ctx.stroke();

  // Header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#82e4ed';
  ctx.font = 'bold 18px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(
    payload.isBn
      ? 'ZIHNORA  ·  সাপ্তাহিক অভিভাবক ও মেন্টর প্রগ্রেস রিপোর্ট'
      : 'ZIHNORA  ·  WEEKLY PARENT & MENTOR PROGRESS REPORT',
    80,
    98
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8c98a';
  ctx.font = 'bold 16px "DM Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(payload.weekLabel, 1120, 98);

  // Divider
  ctx.strokeStyle = 'rgba(169, 190, 220, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(80, 118);
  ctx.lineTo(1120, 118);
  ctx.stroke();

  // Student Identity
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(payload.studentName.slice(0, 36), 80, 178);

  ctx.fillStyle = '#93a3bc';
  ctx.font = '600 18px "DM Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(
    `${payload.targetExam || 'Academic Scholar'}  ·  ${payload.batchTag || 'ZIHNORA Batch'}`,
    80,
    212
  );

  // Study Hours Formatting
  const hrs = Math.floor(payload.totalMinutes / 60);
  const mins = payload.totalMinutes % 60;
  const studyStr = payload.isBn
    ? `${hrs} ঘ. ${mins} মি.`
    : `${hrs}h ${mins}m`;

  // 4 Primary KPI Cards
  const kpis = [
    {
      label: payload.isBn ? 'সাপ্তাহিক পড়াশোনা' : 'WEEKLY STUDY',
      val: studyStr,
      sub: payload.isBn
        ? `${payload.targetHitDays}/৭ দিন টার্গেট পূরণ`
        : `${payload.targetHitDays}/7 days target hit`,
      color: '#83a9ff',
    },
    {
      label: payload.isBn ? 'ধারাবাহিক স্ট্রিক' : 'CONSISTENCY STREAK',
      val: payload.isBn ? `${payload.streakDays} দিন` : `${payload.streakDays} Days`,
      sub: `XP: ${payload.xp}`,
      color: '#e8c98a',
    },
    {
      label: payload.isBn ? 'সালাত আদায় (৭ দিন)' : 'SALAH ADHERENCE (7D)',
      val: `${payload.salahCompleted7d} / ${payload.salahTotal7d}`,
      sub: `${Math.round((payload.salahCompleted7d / Math.max(1, payload.salahTotal7d)) * 100)}% ${
        payload.isBn ? 'নিয়মিততা' : 'regularity'
      }`,
      color: '#7edbb0',
    },
    {
      label: payload.isBn ? 'লাইভ/মক এক্সাম গড়' : 'EXAM / MOCK AVG',
      val: payload.avgExamPercent !== null ? `${payload.avgExamPercent}%` : '—',
      sub: payload.isBn
        ? `${payload.examsTaken7d}টি পরীক্ষা সম্পন্ন`
        : `${payload.examsTaken7d} tests completed`,
      color: '#82e4ed',
    },
  ];

  const cardW = 244;
  const gap = 21;
  const startX = 80;
  kpis.forEach((k, idx) => {
    const cx = startX + idx * (cardW + gap);
    const cy = 252;
    drawRoundedRect(ctx, cx, cy, cardW, 152, 16);
    ctx.fillStyle = 'rgba(11, 20, 34, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(169, 190, 220, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#93a3bc';
    ctx.font = 'bold 13px "DM Sans", "Hind Siliguri", sans-serif';
    ctx.fillText(k.label, cx + 20, cy + 36);

    ctx.fillStyle = k.color;
    ctx.font = '800 32px "JetBrains Mono", "Hind Siliguri", sans-serif';
    ctx.fillText(k.val, cx + 20, cy + 88);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 14px "DM Sans", "Hind Siliguri", sans-serif';
    ctx.fillText(k.sub, cx + 20, cy + 124);
  });

  // Top Subjects Progress Panel
  drawRoundedRect(ctx, 80, 438, 1040, 224, 18);
  ctx.fillStyle = 'rgba(16, 24, 39, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(169, 190, 220, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#82e4ed';
  ctx.font = 'bold 16px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(
    payload.isBn ? 'বিষয়ভিত্তিক সাপ্তাহিক অগ্রগতি' : 'SUBJECT-WISE WEEKLY FOCUS BREAKDOWN',
    108,
    476
  );

  const subjects = payload.topSubjects.slice(0, 4);
  if (subjects.length === 0) {
    ctx.fillStyle = '#93a3bc';
    ctx.font = '500 17px "DM Sans", "Hind Siliguri", sans-serif';
    ctx.fillText(
      payload.isBn
        ? 'এই সপ্তাহে এখনো কোনো বিষয়ভিত্তিক ফোকাস সেশন রেকর্ড হয়নি।'
        : 'No subject-specific focus sessions logged this week yet.',
      108,
      540
    );
  } else {
    const maxMins = Math.max(...subjects.map((s) => s.minutes), 1);
    subjects.forEach((item, idx) => {
      const rowY = 508 + idx * 36;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f4f7fc';
      ctx.font = '600 16px "DM Sans", "Hind Siliguri", sans-serif';
      ctx.fillText(item.subject.slice(0, 26), 108, rowY + 12);

      // Bar Track
      const barX = 360;
      const barW = 580;
      drawRoundedRect(ctx, barX, rowY, barW, 14, 7);
      ctx.fillStyle = 'rgba(169, 190, 220, 0.14)';
      ctx.fill();

      const fillW = Math.max(16, Math.round((item.minutes / maxMins) * barW));
      drawRoundedRect(ctx, barX, rowY, fillW, 14, 7);
      ctx.fillStyle = idx === 0 ? '#83a9ff' : idx === 1 ? '#7edbb0' : '#82e4ed';
      ctx.fill();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#e8c98a';
      ctx.font = 'bold 15px "JetBrains Mono", "Hind Siliguri", sans-serif';
      ctx.fillText(`${item.minutes}m`, 1092, rowY + 12);
    });
  }

  // Footer
  ctx.textAlign = 'left';
  ctx.fillStyle = '#93a3bc';
  ctx.font = '600 15px "DM Sans", sans-serif';
  ctx.fillText(
    `Generated: ${new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}  ·  Daily Goal: ${payload.dailyTargetMinutes}m`,
    80,
    730
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8c98a';
  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ZIHNORA · Study, Salah & Academic OS', 1120, 720);
  ctx.fillStyle = '#93a3bc';
  ctx.font = '500 13px "DM Sans", sans-serif';
  ctx.fillText('Shareable with Parents & Academic Mentors', 1120, 742);

  return canvas.toDataURL('image/png');
}

export function downloadWeeklyReportPng(payload: WeeklyReportCardPayload): void {
  const url = renderWeeklyReportToDataUrl(payload);
  if (!url) return;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `zihnora_weekly_report_${new Date().toLocaleDateString('en-CA')}.png`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function buildWeeklyShareText(payload: WeeklyReportCardPayload): string {
  const hrs = Math.floor(payload.totalMinutes / 60);
  const mins = payload.totalMinutes % 60;
  const subjectsLine = payload.topSubjects
    .slice(0, 3)
    .map((s) => `${s.subject} (${s.minutes}m)`)
    .join(', ');

  if (payload.isBn) {
    return [
      `ZIHNORA সাপ্তাহিক প্রগ্রেস রিপোর্ট (${payload.weekLabel})`,
      `শিক্ষার্থী: ${payload.studentName}${payload.batchTag ? ` · ${payload.batchTag}` : ''}`,
      `মোট পড়াশোনা: ${hrs} ঘণ্টা ${mins} মিনিট (দৈনিক টার্গেট পূরণ: ${payload.targetHitDays}/৭ দিন)`,
      `ধারাবাহিক স্ট্রিক: ${payload.streakDays} দিন · মোট XP: ${payload.xp}`,
      `সালাত আদায় (৭ দিন): ${payload.salahCompleted7d}/${payload.salahTotal7d} ওয়াক্ত`,
      payload.avgExamPercent !== null
        ? `পরীক্ষার গড় স্কোর: ${payload.avgExamPercent}% (${payload.examsTaken7d}টি পরীক্ষা)`
        : `পরীক্ষা সম্পন্ন: ${payload.examsTaken7d}টি`,
      subjectsLine ? `শীর্ষ বিষয়: ${subjectsLine}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `ZIHNORA Weekly Progress Report (${payload.weekLabel})`,
    `Scholar: ${payload.studentName}${payload.batchTag ? ` · ${payload.batchTag}` : ''}`,
    `Total Focus: ${hrs}h ${mins}m (${payload.targetHitDays}/7 daily targets met)`,
    `Current Streak: ${payload.streakDays} days · Total XP: ${payload.xp}`,
    `Salah Adherence (7d): ${payload.salahCompleted7d}/${payload.salahTotal7d}`,
    payload.avgExamPercent !== null
      ? `Exam / Mock Average: ${payload.avgExamPercent}% (${payload.examsTaken7d} tests)`
      : `Tests Completed: ${payload.examsTaken7d}`,
    subjectsLine ? `Top Subjects: ${subjectsLine}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
