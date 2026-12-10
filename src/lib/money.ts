/** Money is kept as whole paise, so totals add up exactly. */
const whole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

/** "₹1,24,500", or "₹812.50" when there are paise to show. */
export function formatPaise(paise: number): string {
  return (paise % 100 ? exact : whole).format(paise / 100);
}
