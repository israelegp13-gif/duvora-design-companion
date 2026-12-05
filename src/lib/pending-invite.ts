const KEY = "duvora_invite";
export const savePendingInvite = (code: string) => sessionStorage.setItem(KEY, code.replace(/[^A-Za-z0-9]/g, "").slice(0, 16));
export const takePendingInvite = () => {
  const c = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  return c;
};
export const WELCOMED_KEY = "duvora_welcomed";
