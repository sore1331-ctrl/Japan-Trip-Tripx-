export function formatJPY(amount: number): string {
  return "¥" + Math.round(amount).toLocaleString("en-GB");
}

export function formatGBP(amount: number): string {
  return (
    "£" +
    amount.toLocaleString("en-GB", {
      minimumFractionDigits: Math.abs(amount) >= 1000 ? 0 : 2,
      maximumFractionDigits: Math.abs(amount) >= 1000 ? 0 : 2,
    })
  );
}

export function jpyToGbp(jpy: number, rate: number): number {
  return jpy * rate;
}
