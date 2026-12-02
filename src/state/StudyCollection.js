const STORAGE_KEY = 'pastel_drink_studio_studies_v1';
const MAX_SAVED_STUDIES = 4;

export class StudyCollection {
  constructor() {
    this.studies = this._load();
  }

  _load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_STUDIES) : [];
    } catch {
      return [];
    }
  }

  _persist() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.studies));
    } catch {
      // Ignore storage quota / privacy mode errors gracefully
    }
  }

  list() {
    return this.studies;
  }

  save({ cupType, presetKey, drinkSnap, toppingSnap, thumbDataUrl }) {
    const entry = {
      id: `study_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      cupType,
      presetKey,
      drinkSnap,
      toppingSnap,
      thumbDataUrl,
      savedAt: Date.now()
    };
    this.studies.unshift(entry);
    if (this.studies.length > MAX_SAVED_STUDIES) {
      this.studies.length = MAX_SAVED_STUDIES;
    }
    this._persist();
    return entry;
  }

  remove(id) {
    const prevLen = this.studies.length;
    this.studies = this.studies.filter((s) => s.id !== id);
    if (this.studies.length !== prevLen) {
      this._persist();
      return true;
    }
    return false;
  }
}
