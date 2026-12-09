const unlockCode = "1125";
const lockCode = "2006";
let unlockedInMemory: boolean | undefined;
const storageKey = "papership:archive-unlocked";

export function isArchiveUnlocked(): boolean {
 try {
  return sessionStorage.getItem(storageKey) === "1";
 } catch {
  return unlockedInMemory ?? false;
 }
}

export function listenForArchiveCode(onChange: (unlocked: boolean) => void): () => void {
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
  digits = (digits + event.key).slice(-unlockCode.length);
  if (digits !== unlockCode && digits !== lockCode) return;

  const unlocked = digits === unlockCode;
  unlockedInMemory = unlocked;

  digits = "";
  try {
   if (unlocked) sessionStorage.setItem(storageKey, "1");
   else sessionStorage.removeItem(storageKey);
  } catch {
   // The current archive can still be unlocked when storage is disabled.
  }
  window.dispatchEvent(new Event("papership:archive-visibility-change"));
  onChange(unlocked);
 }

 window.addEventListener("keydown", onKeyDown);
 return () => window.removeEventListener("keydown", onKeyDown);
}
