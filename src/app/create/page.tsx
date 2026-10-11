"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, ChevronRight, Loader2, MessageCircle, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { HDate, gematriya } from "@hebcal/core";
import { createStudyEvent, updateEventImage, checkRecentDuplicateEvent } from "@/lib/events";
import { db, isMockMode } from "@/lib/firebase";
import { ref, get, update } from "firebase/database";

const HEBREW_MONTHS_REGULAR = [
  { he: "תשרי", en: "Tishrei" }, { he: "חשוון", en: "Cheshvan" }, { he: "כסלו", en: "Kislev" },
  { he: "טבת", en: "Tevet" }, { he: "שבט", en: "Sh'vat" }, { he: "אדר", en: "Adar" },
  { he: "ניסן", en: "Nisan" }, { he: "אייר", en: "Iyyar" }, { he: "סיוון", en: "Sivan" },
  { he: "תמוז", en: "Tamuz" }, { he: "אב", en: "Av" }, { he: "אלול", en: "Elul" },
];

const HEBREW_MONTHS_LEAP = [
  { he: "תשרי", en: "Tishrei" }, { he: "חשוון", en: "Cheshvan" }, { he: "כסלו", en: "Kislev" },
  { he: "טבת", en: "Tevet" }, { he: "שבט", en: "Sh'vat" }, { he: "אדר א'", en: "Adar I" }, { he: "אדר ב'", en: "Adar II" },
  { he: "ניסן", en: "Nisan" }, { he: "אייר", en: "Iyyar" }, { he: "סיוון", en: "Sivan" },
  { he: "תמוז", en: "Tamuz" },  { he: "אב", en: "Av" },
  { he: "אלול", en: "Elul" },
];

const HEBREW_DAYS = Array.from({length: 30}, (_, i) => i + 1);

const HebrewDateSelector = ({ value, onChange, label, years }: any) => {
  const isLeap = HDate.isLeapYear(value.year);
  const months = isLeap ? HEBREW_MONTHS_LEAP : HEBREW_MONTHS_REGULAR;
  
  // Safety check: if month is Adar I/II but year is not leap, fallback to Adar
  if (!isLeap && (value.month === "Adar I" || value.month === "Adar II")) {
    setTimeout(() => onChange({ ...value, month: "Adar" }), 0);
  }
  // Safety check: if month is Adar but year is leap, fallback to Adar I
  if (isLeap && value.month === "Adar") {
    setTimeout(() => onChange({ ...value, month: "Adar I" }), 0);
  }

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      <div className="flex gap-2" dir="rtl">
        <select 
          className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
          value={value.day}
          onChange={(e) => onChange({ ...value, day: parseInt(e.target.value) })}
        >
          {HEBREW_DAYS.map(d => (
            <option key={d} value={d}>{gematriya(d)}</option>
          ))}
        </select>
        <select 
          className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
          value={value.month}
          onChange={(e) => onChange({ ...value, month: e.target.value })}
        >
          {months.map(m => (
            <option key={m.en} value={m.en}>{m.he}</option>
          ))}
        </select>
        <select 
          className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
          value={value.year}
          onChange={(e) => onChange({ ...value, year: parseInt(e.target.value) })}
        >
          {years.map((y: number) => (
            <option key={y} value={y}>{gematriya(y)}</option>
          ))}
        </select>
      </div>
    </div>
  );
};

function CreateEvent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams?.get("edit");
  const duplicateId = searchParams?.get("duplicate");
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [dateMode, setDateMode] = useState<"hebrew" | "gregorian">("hebrew");
  
  const currentYear = new HDate().getFullYear();
  const [targetType, setTargetType] = useState<"shloshim" | "yahrzeit" | "custom">("shloshim");
  const [yahrzeitYear, setYahrzeitYear] = useState<number>(currentYear);
  const [customTargetDate, setCustomTargetDate] = useState({ day: 1, month: "Tishrei", year: currentYear });
  const [createdEventId, setCreatedEventId] = useState<string | null>(null);
  const [previousEventId, setPreviousEventId] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedDuplicateLink, setCopiedDuplicateLink] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  
  const [formData, setFormData] = useState({
    deceasedName: "",
    deceasedGender: "male" as "male" | "female",
    organizerName: "",
    organizerPhone: "",
    organizerEmail: "",
    whatsappGroup: "",
    showGregorian: false,
    photoUrl: "",
  });

  const [deceasedTitleOption, setDeceasedTitleOption] = useState('ז"ל');
  const [customDeceasedTitle, setCustomDeceasedTitle] = useState("");

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [duplicateWarningEvent, setDuplicateWarningEvent] = useState<any>(null);
  const [skipDuplicateCheck, setSkipDuplicateCheck] = useState(false);

  // Gregorian dates
  const [gregPassingDate, setGregPassingDate] = useState("");
  const [gregBurialDate, setGregBurialDate] = useState("");

  // Hebrew dates
  const [hebPassingDate, setHebPassingDate] = useState({ day: 1, month: "Tishrei", year: currentYear });
  const [hebBurialDate, setHebBurialDate] = useState({ day: 1, month: "Tishrei", year: currentYear });

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedImage(e.target.files[0]);
    }
  };

  // Load existing data if editing or duplicating
  useEffect(() => {
    const fetchId = editId || duplicateId;
    if (fetchId) {
      if (editId) setIsEditMode(true);
      const fetchEvent = async () => {
        let ev: any = null;
        if (isMockMode) {
          const res = await fetch(`/api/mockdb`);
          const data = await res.json();
          ev = data?.events?.[fetchId];
        } else {
          const snap = await get(ref(db, `events/${fetchId}`));
          if (snap.exists()) ev = snap.val();
        }

        if (ev) {
          setFormData({
            deceasedName: ev.deceasedName,
            deceasedGender: ev.deceasedGender || "male",
            organizerName: ev.organizerName || "",
            organizerPhone: ev.organizerPhone || "",
            organizerEmail: ev.organizerEmail || "",
            whatsappGroup: ev.whatsappGroup || "",
            showGregorian: ev.showGregorian !== false,
            photoUrl: ev.photoUrl || ""
          });
          if (ev.deceasedTitle) {
            if (['ז"ל', 'זצ"ל', 'ע"ה', ''].includes(ev.deceasedTitle)) {
              setDeceasedTitleOption(ev.deceasedTitle === '' ? 'ללא תוספת' : ev.deceasedTitle);
            } else {
              setDeceasedTitleOption('אחר');
              setCustomDeceasedTitle(ev.deceasedTitle);
            }
          }
          if (ev.passingDate && ev.burialDate) {
            setDateMode('hebrew');
            setGregPassingDate(ev.passingDate);
            setGregBurialDate(ev.burialDate);
            
            // Extract safely using T12:00:00Z to avoid timezone day shifts
            const passHDate = new HDate(new Date(ev.passingDate + "T12:00:00Z"));
            const burHDate = new HDate(new Date(ev.burialDate + "T12:00:00Z"));
            setHebPassingDate({ day: passHDate.getDate(), month: passHDate.getMonthName(), year: passHDate.getFullYear() });
            setHebBurialDate({ day: burHDate.getDate(), month: burHDate.getMonthName(), year: burHDate.getFullYear() });
          }
          
          if (duplicateId) {
            setPreviousEventId(duplicateId);
            setTargetType('yahrzeit');
            setYahrzeitYear(currentYear);
          } else {
            if (ev.targetType) setTargetType(ev.targetType);
            if (ev.previousEventId) setPreviousEventId(ev.previousEventId);
            
            if (ev.targetDateStr && ev.targetType === 'custom') {
              const custHDate = new HDate(new Date(ev.targetDateStr + "T12:00:00Z"));
              setCustomTargetDate({ day: custHDate.getDate(), month: custHDate.getMonthName(), year: custHDate.getFullYear() });
            } else if (ev.targetDateStr && ev.targetType === 'yahrzeit') {
              const yHDate = new HDate(new Date(ev.targetDateStr + "T12:00:00Z"));
              setYahrzeitYear(yHDate.getFullYear());
            }
          }
        }
      };
      fetchEvent();
    }
  }, [editId, duplicateId, currentYear]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      let passingDateStr = "";
      let burialDateStr = "";

      const toSafeDateStr = (hDate: any) => {
        const g = hDate.greg();
        return `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, '0')}-${String(g.getDate()).padStart(2, '0')}`;
      };

      if (dateMode === "hebrew") {
        const hPassing = new HDate(hebPassingDate.day, hebPassingDate.month, hebPassingDate.year);
        const hBurial = new HDate(hebBurialDate.day, hebBurialDate.month, hebBurialDate.year);
        passingDateStr = toSafeDateStr(hPassing);
        burialDateStr = toSafeDateStr(hBurial);
      } else {
        passingDateStr = gregPassingDate;
        burialDateStr = gregBurialDate;
      }

      let shloshimDateHebrew = "";
      let yahrzeitDateHebrew = "";
      let shloshimDateStr = "";
      let yahrzeitDateStr = "";
      let targetDateStr = "";
      let targetDateHebrew = "";

      if (passingDateStr) {
        const pDate = new Date(passingDateStr + "T12:00:00Z");
        const bDate = burialDateStr ? new Date(burialDateStr + "T12:00:00Z") : pDate;
        const passHDate = new HDate(pDate);
        const burHDate = new HDate(bDate);
        
        const shloshimHDate = burHDate.add(29, 'd'); 
        const yahrzeitHDate = passHDate.add(1, 'y');
        shloshimDateHebrew = shloshimHDate.renderGematriya(true);
        yahrzeitDateHebrew = yahrzeitHDate.renderGematriya(true);
        shloshimDateStr = `${toSafeDateStr(shloshimHDate)}T12:00:00Z`;
        yahrzeitDateStr = `${toSafeDateStr(yahrzeitHDate)}T12:00:00Z`;
        
        if (targetType === 'custom') {
           const hCustom = new HDate(customTargetDate.day, customTargetDate.month, customTargetDate.year);
           targetDateStr = `${toSafeDateStr(hCustom)}T12:00:00Z`;
           targetDateHebrew = hCustom.renderGematriya(true);
        } else if (targetType === 'yahrzeit') {
           const hYahrzeit = new HDate(passHDate.getDate(), passHDate.getMonthName(), yahrzeitYear);
           targetDateStr = `${toSafeDateStr(hYahrzeit)}T12:00:00Z`;
           targetDateHebrew = hYahrzeit.renderGematriya(true);
        }
      }

      if (!isEditMode && !skipDuplicateCheck) {
        const duplicateEvent = await checkRecentDuplicateEvent(formData.deceasedName, passingDateStr, burialDateStr);
        if (duplicateEvent) {
          setDuplicateWarningEvent(duplicateEvent);
          setIsSubmitting(false);
          return;
        }
      }

      const payload = {
        ...formData,
        deceasedTitle: deceasedTitleOption === 'אחר' ? customDeceasedTitle : (deceasedTitleOption === 'ללא תוספת' ? '' : deceasedTitleOption),
        passingDate: passingDateStr,
        burialDate: burialDateStr,
        targetType,
        targetDateStr,
        targetDateHebrew,
        previousEventId,
        shloshimDateStr,
        yahrzeitDateStr,
        shloshimDateHebrew,
        yahrzeitDateHebrew,
      };

      if (isEditMode && editId) {
        // Just update existing event
        if (isMockMode) {
          for (const key of Object.keys(payload)) {
             await fetch(`/api/mockdb?path=events/${editId}/${key}`, { method: 'PUT', body: JSON.stringify((payload as any)[key]) });
          }
        } else {
          await update(ref(db, `events/${editId}`), payload);
        }
        
        if (selectedImage) {
          await updateEventImage(editId, selectedImage);
        }
        
        router.push(`/event/${editId}`);
        return;
      }
      
      const eventId = await createStudyEvent(payload, selectedImage);
      
      // Save to localStorage as organizer
      const orgEvents = JSON.parse(localStorage.getItem("organizedEvents") || "[]");
      orgEvents.push(eventId);
      localStorage.setItem("organizedEvents", JSON.stringify(orgEvents));

      setCreatedEventId(eventId);
    } catch (error: any) {
      console.error("Error creating/editing event", error);
      setErrorMessage(error?.message || "חלה שגיאה בשמירת האירוע. אנא נסה שנית.");
      setIsSubmitting(false);
    }
  };

  const years = Array.from({ length: 23 }, (_, i) => currentYear - 2 + i);

  if (createdEventId) {
    let url = "";
    if (typeof window !== "undefined") {
      url = `${window.location.origin}/event/${createdEventId}`;
    }
    const text = encodeURIComponent(`שלום, פתחת אירוע ב'משנה-נשמה'.\nזה הקישור האישי שלך לניהול האירוע (שמור אותו!):\n${url}`);
    
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 max-w-sm w-full text-center space-y-6">
          <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800">האירוע נוצר בהצלחה!</h2>
          <p className="text-slate-600 text-sm">
            כדי שלא תאבד את הגישה לניהול האירוע בעתיד, מומלץ לשמור את הקישור אצלך.
          </p>
          <div className="flex flex-col gap-3 mt-4">
            <a 
              href={`https://wa.me/?text=${text}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-[#25D366] hover:bg-[#128C7E] text-white py-4 rounded-xl transition font-bold shadow-md flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-5 h-5" />
              שמור קישור בוואצפ
            </a>
            <button 
              onClick={() => router.push(`/event/${createdEventId}`)}
              className="w-full bg-slate-100 text-slate-700 hover:bg-slate-200 py-4 rounded-xl transition font-bold"
            >
              המשך לאירוע
            </button>
          </div>
        </div>
      </div>
    );
  }

  // HebrewDateSelector moved outside

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-10">
      <header className="bg-white shadow-sm p-4 flex items-center sticky top-0 z-10">
        <Link href={editId ? `/event/${editId}` : "/"} className="p-2 -ml-2 text-slate-500 hover:text-slate-800 transition">
          <ChevronRight className="w-6 h-6" />
        </Link>
        <h1 className="text-xl font-bold text-slate-800 mr-2">{isEditMode ? "עריכת הגדרות אירוע" : "צור אירוע לימוד חדש"}</h1>
      </header>

      <main className="flex-1 p-6 max-w-md mx-auto w-full">
        <form onSubmit={handleSubmit} className="space-y-6">
          
          <section className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 space-y-4">
            <h2 className="text-lg font-semibold text-blue-900 flex items-center">
              פרטי הנפטר
            </h2>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">תמונת הנפטר <span className="text-slate-400 font-normal">(רשות)</span></label>
              
              <div className="flex items-center gap-4 mb-2">
                {(selectedImage || formData.photoUrl) && (
                   <img 
                      src={selectedImage ? URL.createObjectURL(selectedImage) : formData.photoUrl} 
                      alt="Preview" 
                      className="w-16 h-16 rounded-full object-cover border border-slate-200 shadow-sm" 
                   />
                )}
                <div className="flex-1">
                   <button 
                     type="button" 
                     onClick={handleImageClick}
                     className="w-full border-2 border-dashed border-slate-300 rounded-xl p-3 text-center hover:bg-slate-50 transition flex flex-col items-center justify-center gap-2"
                   >
                     <Camera className="w-5 h-5 text-slate-400" />
                     <span className="text-sm text-slate-600 font-medium">
                        {selectedImage ? selectedImage.name : formData.photoUrl ? "החלף תמונה" : "לחץ לבחירת תמונה (אופציונלי)"}
                     </span>
                   </button>
                   <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">שם הנפטר (המלא)</label>
              <input 
                type="text" 
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                placeholder="לדוגמה: דוד בן יוסף"
                value={formData.deceasedName}
                onChange={e => setFormData({...formData, deceasedName: e.target.value})}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">תואר</label>
              <div className="flex flex-wrap gap-2 mb-3">
                {['ז"ל', 'זצ"ל', 'ע"ה', 'הי"ד', 'ללא תוספת', 'אחר'].map(option => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setDeceasedTitleOption(option)}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition border ${deceasedTitleOption === option ? 'bg-blue-100 text-blue-700 border-blue-200 shadow-sm' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}
                  >
                    {option}
                  </button>
                ))}
              </div>
              {deceasedTitleOption === 'אחר' && (
                <input 
                  type="text" 
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                  placeholder={'הזן תואר חופשי'}
                  value={customDeceasedTitle}
                  onChange={e => setCustomDeceasedTitle(e.target.value)}
                />
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">מגדר</label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="radio" 
                    name="deceasedGender" 
                    value="male"
                    checked={formData.deceasedGender === "male"}
                    onChange={() => setFormData({...formData, deceasedGender: "male"})}
                    className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-slate-700">איש</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="radio" 
                    name="deceasedGender" 
                    value="female"
                    checked={formData.deceasedGender === "female"}
                    onChange={() => setFormData({...formData, deceasedGender: "female"})}
                    className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-slate-700">אישה</span>
                </label>
              </div>
            </div>

            <div className="bg-slate-50 p-2 rounded-xl flex gap-2 mb-4">
              <button 
                type="button"
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${dateMode === 'hebrew' ? 'bg-white shadow text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}
                onClick={() => setDateMode('hebrew')}
              >
                תאריך עברי
              </button>
              <button 
                type="button"
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${dateMode === 'gregorian' ? 'bg-white shadow text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}
                onClick={() => setDateMode('gregorian')}
              >
                תאריך לועזי
              </button>
            </div>

            {dateMode === "hebrew" ? (
              <div className="space-y-4">
                <HebrewDateSelector 
                  label="תאריך פטירה עברי"
                  value={hebPassingDate}
                  onChange={setHebPassingDate}
                  years={years}
                />
                <HebrewDateSelector 
                  label="תאריך קבורה עברי"
                  value={hebBurialDate}
                  onChange={setHebBurialDate}
                  years={years}
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">תאריך פטירה לועזי</label>
                  <input 
                    type="date" 
                    required={dateMode === "gregorian"}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                    value={gregPassingDate}
                    onChange={e => setGregPassingDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">תאריך קבורה לועזי</label>
                  <input 
                    type="date" 
                    required={dateMode === "gregorian"}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                    value={gregBurialDate}
                    onChange={e => setGregBurialDate(e.target.value)}
                  />
                </div>
              </div>
            )}
            
            <div className="flex items-center gap-3 pt-2 mb-6">
              <input 
                type="checkbox" 
                id="showGregorian" 
                className="w-5 h-5 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                checked={formData.showGregorian}
                onChange={e => setFormData({...formData, showGregorian: e.target.checked})}
              />
              <label htmlFor="showGregorian" className="text-sm text-slate-700">הצג תאריכים לועזיים במסך האירוע</label>
            </div>

            <div className="border-t border-slate-100 pt-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">תאריך יעד לסיום הלמידה</label>
              <select 
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as any)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-400 mb-4"
              >
                <option value="shloshim">יום השלושים (30 יום מהקבורה)</option>
                <option value="yahrzeit">אזכרה שנתית (יארצייט)</option>
                <option value="custom">תאריך מותאם אישית</option>
              </select>

              {targetType === 'yahrzeit' && (
                <div className="mb-4 bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-2">
                  <label className="block text-sm font-medium text-slate-700 mb-2">לאיזו שנה עברית האזכרה מיועדת?</label>
                  <select 
                    value={yahrzeitYear}
                    onChange={(e) => setYahrzeitYear(parseInt(e.target.value))}
                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                  >
                    {[0, 1, 2, 3, 4, 5].map(offset => (
                      <option key={currentYear + offset} value={currentYear + offset}>
                        {gematriya(currentYear + offset)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {targetType === 'custom' && (
                <div className="mb-4 bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-2">
                  <HebrewDateSelector 
                    label="תאריך סיום רצוי"
                    value={customTargetDate}
                    onChange={setCustomTargetDate}
                    years={years}
                  />
                </div>
              )}
            </div>
          </section>

          <section className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 space-y-4">
            <h2 className="text-lg font-semibold text-blue-900">פרטי המארגן</h2>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">שם המארגן</label>
              <input 
                type="text" 
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                value={formData.organizerName}
                onChange={e => setFormData({...formData, organizerName: e.target.value})}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">טלפון נייד</label>
              <input 
                type="tel" 
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                value={formData.organizerPhone}
                onChange={e => setFormData({...formData, organizerPhone: e.target.value})}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">כתובת דוא"ל</label>
              <input 
                type="email" 
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                value={formData.organizerEmail}
                onChange={e => setFormData({...formData, organizerEmail: e.target.value})}
              />
            </div>

            <div className="pt-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">קישור לקבוצת וואצפ (אופציונלי)</label>
              <input 
                type="url" 
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400 text-left"
                placeholder="https://chat.whatsapp.com/..."
                dir="ltr"
                value={formData.whatsappGroup}
                onChange={e => setFormData({...formData, whatsappGroup: e.target.value})}
              />
            </div>
          </section>

          {errorMessage && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2" dir="rtl">
              <span className="text-base">⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}

          <button 
            type="submit" 
            disabled={isSubmitting}
            className="w-full flex items-center justify-center bg-blue-600 text-white font-medium text-lg py-4 rounded-xl hover:bg-blue-700 active:scale-[0.98] transition-all shadow-md disabled:bg-blue-400"
          >
            {isSubmitting ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : isEditMode ? (
              "שמור שינויים"
            ) : (
              "פתח אירוע לימוד"
            )}
          </button>
        </form>
      
        {duplicateWarningEvent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-xl text-center">
              <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <MessageCircle className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">שים לב, אירוע דומה כבר קיים!</h3>
              <p className="text-slate-600 mb-4">
                <strong>{duplicateWarningEvent.organizerName}</strong> (טלפון: {duplicateWarningEvent.organizerPhone}) פתח לאחרונה מחזור לימוד לעילוי נשמת <strong>{duplicateWarningEvent.deceasedName}</strong>.
              </p>
              <p className="text-slate-600 mb-6">
                מס' האירוע הוא: <strong>{duplicateWarningEvent.id}</strong>
              </p>
              
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      const url = window.location.origin + '/join?id=' + duplicateWarningEvent.id;
                      navigator.clipboard.writeText(url);
                      setCopiedDuplicateLink(true);
                      setTimeout(() => setCopiedDuplicateLink(false), 2500);
                    }
                  }}
                  className="w-full flex items-center justify-center bg-blue-50 text-blue-700 font-medium py-3 rounded-xl hover:bg-blue-100 transition-colors"
                >
                  {copiedDuplicateLink ? "✓ הקישור הועתק בהצלחה!" : "העתק קישור להצטרפות במקום לפתוח חדש"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = '/event/' + duplicateWarningEvent.id;
                  }}
                  className="w-full flex items-center justify-center bg-slate-100 text-slate-700 font-medium py-3 rounded-xl hover:bg-slate-200 transition-colors"
                >
                  מעבר לאירוע הקיים
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    setDuplicateWarningEvent(null);
                    setSkipDuplicateCheck(true);
                    setTimeout(() => {
                      const form = document.querySelector('form');
                      if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                    }, 100);
                  }}
                  className="w-full flex items-center justify-center bg-transparent border-2 border-red-200 text-red-600 font-medium py-3 rounded-xl hover:bg-red-50 transition-colors mt-2"
                >
                  בכל זאת אני מעוניין לפתוח אירוע חדש
                </button>
                <button
                  type="button"
                  onClick={() => setDuplicateWarningEvent(null)}
                  className="w-full flex items-center justify-center text-slate-400 font-medium py-2 hover:text-slate-600"
                >
                  ביטול וחזרה אחורה
                </button>
              </div>
            </div>
          </div>
        )}

      </main>
      
      <footer className="mt-8 text-slate-400 text-sm text-center px-4 max-w-lg mx-auto pb-4">
        <p className="text-xs opacity-70">מספרי הטלפון והשמות נשמרים במערכת באופן מאובטח, משמשים אך ורק לצורך תזכורות הלימוד, ולא יועברו לעולם לשום צד שלישי.</p>
      </footer>
    </div>
  );
}

export default function CreateEventPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CreateEvent />
    </Suspense>
  );
}
