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
        return JSON.stringify({
            ...project,
            floors: project.floors.map(floor => {
                const dataUrl = floor.blueprint?.dataUrl;
                if (!dataUrl) return floor;
                const id = this.ids.get(dataUrl) ?? this.addImage(dataUrl);
                return { ...floor, blueprint: { ...floor.blueprint, dataUrl: REF + id } };
            })
        });
    }

    /** Odwrotność pack(). Brakujący obraz daje piętro bez podkładu, reszta projektu zostaje. */
    unpack(json) {
        const project = JSON.parse(json);
        for (const floor of project.floors) {
            const ref = floor.blueprint?.dataUrl;
            if (ref?.startsWith(REF)) floor.blueprint.dataUrl = this.images.get(ref.slice(REF.length)) ?? null;
        }
        return project;
    }

    /** Identyfikatory obrazów użytych w migawce. */
    static imageIds(json) {
        return [...new Set(JSON.parse(json).floors
            .map(floor => floor.blueprint?.dataUrl)
            .filter(ref => ref?.startsWith(REF))
            .map(ref => ref.slice(REF.length)))];
    }
}
