export const validateName = (v: string): string | undefined => (v.trim() ? undefined : "Enter your name.");
export const validateEmail = (v: string): string | undefined =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? undefined : "Enter a valid email address, like name@example.com.";
export const validatePassword = (v: string): string | undefined => {
  if (v.length < 8) return "Use at least 8 characters.";
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return "Include at least one letter and one number.";
  return undefined;
};
