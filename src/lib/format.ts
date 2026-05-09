export const fmtMoney = (n: number) =>
  "$" + (n ?? 0).toLocaleString("en-US", { maximumFractionDigits: 0 });

export const fmtMinutes = (m: number) => {
  const h = Math.floor(m / 60);
  const min = m % 60;
  return h > 0 ? `${h}h ${min}m` : `${min}m`;
};

export const dayName = (n: number) =>
  ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][n] ?? "";

export const dayShort = (n: number) =>
  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][n] ?? "";

export const todayDow = () => new Date().getDay();
