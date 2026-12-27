export function saveWish(message: string) {
  sessionStorage.setItem("genie-wish", message);
}
