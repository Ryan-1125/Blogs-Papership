const archiveCode = "1125";
const storageKey = "papership:archive-unlocked";

export function isArchiveUnlocked(): boolean {
 try {
  return sessionStorage.getItem(storageKey) === "1";
 } catch {
  return false;
 }
}

export function listenForArchiveCode(unlock: () => void): () => void {
 let digits = "";
 let lastKeyTime = 0;

 function onKeyDown(event: KeyboardEvent) {
  if (event.repeat || event.isComposing) return;
  const target = event.target;
  const editing = target instanceof HTMLElement &&
   (target.isContentEditable || target.closest("input, textarea, select, [role='textbox']"));
  if (editing || event.ctrlKey || event.metaKey || event.altKey || !/^[0-9]$/.test(event.key)) {
   digits = "";
   return;
  }

  const now = performance.now();
  if (now - lastKeyTime > 3000) digits = "";
  lastKeyTime = now;
  digits = (digits + event.key).slice(-archiveCode.length);
  if (digits !== archiveCode) return;

  digits = "";
  try {
   sessionStorage.setItem(storageKey, "1");
  } catch {
   // The current archive can still be unlocked when storage is disabled.
  }
  window.dispatchEvent(new Event("papership:archive-unlocked"));
  unlock();
 }

 window.addEventListener("keydown", onKeyDown);
 return () => window.removeEventListener("keydown", onKeyDown);
}
