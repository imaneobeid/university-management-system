const pad = (n) => String(n).padStart(2, '0');

// Today as YYYY-MM-DD (local time)
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Current month as YYYY-MM (local time)
export const thisMonth = () => today().slice(0, 7);

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

// "2026-11" -> "November 2026"
export const monthLabel = (m) => (m ? `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}` : '');
