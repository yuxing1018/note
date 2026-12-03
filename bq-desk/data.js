/* 公开版示例数据：不含任何个人信息，只演示功能。本人数据在 personal-data.js（不发布） */
window.SEED = (function () {
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day = (offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return ymd(d);
  };

  const boards = [
    { id: 'walkthrough', name: '', tone: 'lavender', desc: '', links: [], pinned: false },
    { id: 'inspection', name: '', tone: 'mist', desc: '', links: [], pinned: false },
    { id: 'ugc', name: '', tone: 'blush', desc: '', links: [], pinned: false },
    { id: 'aivideo', name: '', tone: 'mint', desc: '', links: [], pinned: false },
    { id: 'docs', name: '', tone: 'cream', desc: '', links: [], pinned: false },
    { id: 'special', name: '', tone: 'sand', desc: '', links: [], pinned: false }
  ];

  const notes = [];

  return {
    version: 1,
    boards: boards,
    notes: notes,
    profile: { name: '', role: '', org: '', photo: '' },
    meta: { updatedAt: Date.now() }
  };
})();
