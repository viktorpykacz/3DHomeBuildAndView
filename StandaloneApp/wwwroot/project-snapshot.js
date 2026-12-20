// Migawki projektu do cofania i autozapisu. Obrazy podkładów mają po kilkanaście MB i prawie nigdy
// się nie zmieniają, więc są trzymane raz, a w migawce zostaje tylko odwołanie. Bez DOM i Three.js.

const REF = 'image-ref:';

export class SnapshotStore {
    /** @param newId funkcja zwracająca niepowtarzalny identyfikator obrazu */
    constructor(newId) {
        this.newId = newId;
        this.clear();
    }

    /** Zapomina obrazy. Wcześniejszych migawek nie da się już odtworzyć. */
    clear() {
        this.images = new Map(); // id -> dataUrl
        this.ids = new Map();    // dataUrl -> id
    }

    addImage(dataUrl, id = this.newId()) {
        this.images.set(id, dataUrl);
        this.ids.set(dataUrl, id);
        return id;
    }

    /** Projekt jako tekst JSON z odwołaniami zamiast obrazów. Nie zmienia projektu. */
    pack(project) {
        const ref = holder => {
            const dataUrl = holder?.dataUrl;
            return dataUrl ? { ...holder, dataUrl: REF + (this.ids.get(dataUrl) ?? this.addImage(dataUrl)) } : holder;
        };
        const packed = { ...project, floors: project.floors.map(floor => floor.blueprint?.dataUrl ? { ...floor, blueprint: ref(floor.blueprint) } : floor) };
        if (project.outdoor?.map?.dataUrl) packed.outdoor = { ...project.outdoor, map: ref(project.outdoor.map) };
        if (project.journal?.length) packed.journal = project.journal.map(entry => entry.photos?.length ? { ...entry, photos: entry.photos.map(ref) } : entry);
        return JSON.stringify(packed);
    }

    /** Odwrotność pack(). Brakujący obraz daje piętro bez podkładu, reszta projektu zostaje. */
    unpack(json) {
        const project = JSON.parse(json);
        for (const holder of holders(project)) holder.dataUrl = this.images.get(holder.dataUrl.slice(REF.length)) ?? null;
        return project;
    }

    /** Identyfikatory obrazów użytych w migawce. */
    static imageIds(json) {
        return [...new Set(holders(JSON.parse(json)).map(holder => holder.dataUrl.slice(REF.length)))];
    }
}

/** Miejsca z odwołaniem do obrazu: podkłady pięter, mapa działki i zdjęcia dziennika budowy. */
const holders = project => [...project.floors.map(floor => floor.blueprint), project.outdoor?.map, ...(project.journal || []).flatMap(entry => entry.photos || [])]
    .filter(holder => typeof holder?.dataUrl === 'string' && holder.dataUrl.startsWith(REF));
