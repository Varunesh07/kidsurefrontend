export function validPhone(value) {
  if (typeof value !== 'string' || !/^\+?[\d ()-]+$/.test(value.trim())) return false;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 && !/^0+$/.test(digits) && digits !== '0440000000';
}
