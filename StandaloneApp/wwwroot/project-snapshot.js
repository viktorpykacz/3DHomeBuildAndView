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
        const isPictured = f => !!f.photo?.dataUrl, withPhotos = floor => floor.furnitures?.some(isPictured) ? { ...floor, furnitures: floor.furnitures.map(f => isPictured(f) ? { ...f, photo: ref(f.photo) } : f) } : floor;
        packed.floors = packed.floors.map(withPhotos);
        if (project.variants?.some(v => v.data?.floors)) packed.variants = project.variants.map(v => v.data?.floors ? { ...v, data: { ...v.data, floors: v.data.floors.map(withPhotos) } } : v);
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

const furniturePhotos = floors => (floors || []).flatMap(floor => (floor.furnitures || []).map(f => f.photo));
/** Miejsca z odwołaniem do obrazu: podkłady pięter, mapa działki, zdjęcia dziennika budowy i obrazy na meblach (także w wariantach). */
const holders = project => [...project.floors.map(floor => floor.blueprint), project.outdoor?.map, ...(project.journal || []).flatMap(entry => entry.photos || []), ...furniturePhotos(project.floors), ...(project.variants || []).flatMap(v => furniturePhotos(v.data?.floors))]
    .filter(holder => typeof holder?.dataUrl === 'string' && holder.dataUrl.startsWith(REF));
