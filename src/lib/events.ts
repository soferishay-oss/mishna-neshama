import { ref, set, get, child, serverTimestamp, update } from "firebase/database";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage, isMockMode } from "./firebase";
import { HDate } from "@hebcal/core";

export interface EventData {
  id: string; // The short code (e.g. 1005)
  deceasedName: string;
  deceasedTitle?: string;
  deceasedGender: 'male' | 'female';
  passingDate: string; // YYYY-MM-DD
  burialDate: string; // YYYY-MM-DD
  showGregorian: boolean;
  organizerName: string;
  organizerPhone: string;
  organizerEmail: string;
  whatsappGroup: string;
  photoUrl?: string;
  
  // Calculated or Set Targets
  targetType?: 'shloshim' | 'yahrzeit' | 'custom';
  targetDateStr?: string; // Gregorian ISO target
  targetDateHebrew?: string; // Hebrew date string
  
  // Legacy calculated
  shloshimDateStr: string;
  yahrzeitDateStr: string;
  shloshimDateHebrew?: string;
  yahrzeitDateHebrew?: string;
  createdAt: any;
  previousEventId?: string;
}

/**
 * Resizes and compresses an image in the browser to ensure fast uploads,
 * minimal memory footprint (~40-70KB), and safety against storage quotas.
 */
export async function compressImage(file: File | Blob, maxDimension = 800, quality = 0.75): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || typeof FileReader === "undefined") {
      resolve("");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => resolve("");
    reader.onload = () => {
      const result = reader.result as string;
      if (!result) return resolve("");

      if (typeof document === "undefined") {
        resolve(result);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        try {
          let width = img.width;
          let height = img.height;

          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(result);
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          resolve(dataUrl);
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function dataURLtoBlob(dataurl: string): Blob {
  try {
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  } catch {
    return new Blob([], { type: 'image/jpeg' });
  }
}

// Generate a random 4-5 digit code
async function generateUniqueCode(): Promise<string> {
  const dbRef = ref(db);
  let code = "";
  let exists = true;
  while (exists) {
    code = Math.floor(1000 + Math.random() * 9000).toString(); // 1000-9999
    
    if (isMockMode) {
      const res = await fetch(`/api/mockdb?path=events/${code}`);
      const data = await res.json();
      if (!data) {
        exists = false;
      }
    } else {
      const snapshot = await get(child(dbRef, `events/${code}`));
      if (!snapshot.exists()) {
        exists = false;
      }
    }
  }
  return code;
}

export async function createStudyEvent(
  data: Omit<EventData, "id" | "shloshimDateStr" | "yahrzeitDateStr" | "createdAt" | "shloshimDateHebrew" | "yahrzeitDateHebrew">,
  imageFile?: File | null
): Promise<string> {
  
  // Calculate Dates using hebcal
  const bDate = new Date(data.burialDate);
  const pDate = new Date(data.passingDate);
  
  const burialHDate = new HDate(bDate);
  const passingHDate = new HDate(pDate);
  
  // Shloshim is generally calculated from Burial
  const shloshimHDate = burialHDate.add(29, 'd'); 
  // Yahrzeit is generally calculated from Passing
  const yahrzeitHDate = passingHDate.add(1, 'y');

  const shloshimDateHebrew = shloshimHDate.renderGematriya(true);
  const yahrzeitDateHebrew = yahrzeitHDate.renderGematriya(true);
  
  const shloshimDateStr = shloshimHDate.greg().toISOString();
  const yahrzeitDateStr = yahrzeitHDate.greg().toISOString();

  // Compress image if provided
  let photoUrl = data.photoUrl || "";
  let compressedDataUrl = "";
  if (imageFile) {
    try {
      compressedDataUrl = await compressImage(imageFile);
      if (compressedDataUrl) {
        photoUrl = compressedDataUrl;
      }
    } catch (e) {
      console.warn("Could not compress image:", e);
    }
  }

  if (isMockMode) {
    const code = await generateUniqueCode();

    const eventPayload: EventData = {
      ...data,
      id: code,
      photoUrl,
      showGregorian: data.showGregorian,
      shloshimDateStr,
      yahrzeitDateStr,
      shloshimDateHebrew,
      yahrzeitDateHebrew,
      targetType: data.targetType || 'shloshim',
      targetDateStr: data.targetType === 'custom' ? data.targetDateStr : (data.targetType === 'yahrzeit' ? data.targetDateStr || yahrzeitDateStr : shloshimDateStr),
      targetDateHebrew: data.targetType === 'custom' ? data.targetDateHebrew : (data.targetType === 'yahrzeit' ? data.targetDateHebrew || yahrzeitDateHebrew : shloshimDateHebrew),
      deceasedTitle: data.deceasedTitle || '',
      previousEventId: data.previousEventId || '',
      createdAt: new Date().toISOString(),
    };
    
    await fetch('/api/mockdb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: `events/${code}`,
        data: eventPayload
      })
    });
    
    return code;
  }

  const code = await generateUniqueCode();
  
  // Try uploading to Firebase Storage if available, fallback to compressed base64
  if (compressedDataUrl && storage) {
    try {
      const blob = dataURLtoBlob(compressedDataUrl);
      const fileRef = storageRef(storage, `events/${code}/photo.jpg`);
      await uploadBytes(fileRef, blob);
      const downloadUrl = await getDownloadURL(fileRef);
      if (downloadUrl) {
        photoUrl = downloadUrl;
      }
    } catch (storageErr) {
      console.warn("Firebase Storage upload skipped/failed (quota exceeded or unauthenticated). Falling back to direct database photo:", storageErr);
      // photoUrl remains compressedDataUrl, so the photo is safely preserved in RTDB!
    }
  }

  const eventPayload: EventData = {
    ...data,
    id: code,
    photoUrl,
    shloshimDateStr,
    yahrzeitDateStr,
    shloshimDateHebrew,
    yahrzeitDateHebrew,
    targetType: data.targetType || 'shloshim',
    targetDateStr: data.targetType === 'custom' ? data.targetDateStr : (data.targetType === 'yahrzeit' ? data.targetDateStr || yahrzeitDateStr : shloshimDateStr),
    targetDateHebrew: data.targetType === 'custom' ? data.targetDateHebrew : (data.targetType === 'yahrzeit' ? data.targetDateHebrew || yahrzeitDateHebrew : shloshimDateHebrew),
    deceasedTitle: data.deceasedTitle || '',
    previousEventId: data.previousEventId || '',
    createdAt: serverTimestamp(),
  };

  await set(ref(db, `events/${code}`), eventPayload);
  
  return code;
}

export async function updateEventImage(code: string, imageFile: File): Promise<string> {
  let photoUrl = "";
  try {
    const compressedDataUrl = await compressImage(imageFile);
    photoUrl = compressedDataUrl;

    if (!isMockMode && storage && compressedDataUrl) {
      try {
        const blob = dataURLtoBlob(compressedDataUrl);
        const fileRef = storageRef(storage, `events/${code}/photo.jpg`);
        await uploadBytes(fileRef, blob);
        const downloadUrl = await getDownloadURL(fileRef);
        if (downloadUrl) {
          photoUrl = downloadUrl;
        }
      } catch (storageErr) {
        console.warn("Storage upload failed, falling back to compressed base64:", storageErr);
      }
    }

    if (isMockMode) {
      await fetch(`/api/mockdb?path=events/${code}/photoUrl`, { method: 'PUT', body: JSON.stringify(photoUrl) });
    } else {
      await update(ref(db, `events/${code}`), { photoUrl });
    }
  } catch (err) {
    console.error("Error updating image:", err);
  }
  return photoUrl;
}

export async function checkRecentDuplicateEvent(deceasedName: string, passingDate: string, burialDate: string): Promise<EventData | null> {
  let events: Record<string, EventData> = {};
  if (isMockMode) {
    const res = await fetch('/api/mockdb');
    const data = await res.json();
    events = data.events || {};
  } else {
    const snap = await get(ref(db, 'events'));
    if (snap.exists()) events = snap.val();
  }
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

  let bestMatch: EventData | null = null;
  let bestMatchScore = 0;

  for (const ev of Object.values(events)) {
    // Only require passingDate to match (burial dates are often omitted or guessed differently)
    if (ev.passingDate === passingDate) {
      if (ev.createdAt) {
        const evDate = new Date(typeof ev.createdAt === 'number' ? ev.createdAt : ev.createdAt);
        if (evDate >= oneWeekAgo) {
          const searchNameParts = deceasedName.split(/\s+/).filter(p => p.length > 1);
          const evName = ev.deceasedName || '';
          
          let score = 0;
          if (evName === deceasedName) score = 100;
          else {
            const evNameParts = evName.split(/\s+/);
            for (const part of searchNameParts) {
              if (part.length > 2 && evName.includes(part)) score += 10;
            }
          }
          
          if (score > 0 && score > bestMatchScore) {
            bestMatchScore = score;
            bestMatch = ev;
          }
        }
      }
    }
  }
  return bestMatch;
}
