import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

// Corrige rutas de íconos por defecto de Leaflet al empaquetar con Vite
L.Icon.Default.mergeOptions({
  iconUrl,
  iconRetinaUrl,
  shadowUrl,
});

// Destino de ejemplo para probar el reto de llegada + vibración 
const DESTINO_OBJETIVO = {
  lat: 20.3333,
  lng: -97.9667,
  radioMetros: 80,
};

function calcularDistanciaMetros(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Radio terrestre en metros
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function interpretarErrorGeo(err) {
  switch (err.code) {
    case 1: // PERMISSION_DENIED
      return "Permiso denegado (code 1): habilita la ubicación en el navegador y el sistema operativo.";
    case 2: // POSITION_UNAVAILABLE
      return "Posición no disponible (code 2): no hay señal GPS/red suficiente en este momento.";
    case 3: // TIMEOUT
      return "Tiempo agotado (code 3): la lectura de ubicación tardó más de lo permitido.";
    default:
      return `Error de geolocalización: ${err.message}`;
  }
}

export default function App() {
  const [coords, setCoords] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [cargando, setCargando] = useState(false);
  const [rastreando, setRastreando] = useState(false);
  const [distanciaDestino, setDistanciaDestino] = useState(null);
  const [llegoDestino, setLlegoDestino] = useState(false);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const watchIdRef = useRef(null);

  const geoOptions = {
    enableHighAccuracy: true, // Solicita mayor precisión (GPS/sensores disponibles)
    timeout: 10000, // Máximo 10 segundos por lectura
    maximumAge: 0, // No reutilizar coordenadas viejas en caché
  };

  // Inicializa el mapa una sola vez sobre el div
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current).setView([20.3333, -97.9667], 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    mapRef.current = map;

    return () => {
      if (watchIdRef.current !== null && "geolocation" in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const actualizarMapaYEstado = (pos, dispararAlertaDestino = false) => {
    const { latitude, longitude, accuracy } = pos.coords;
    setCoords({ latitude, longitude, accuracy });
    setErrorMsg("");

    if (mapRef.current) {
      mapRef.current.setView([latitude, longitude], 16);

      if (!markerRef.current) {
        markerRef.current = L.marker([latitude, longitude])
          .addTo(mapRef.current)
          .bindPopup("Ubicación actual")
          .openPopup();
      } else {
        markerRef.current
          .setLatLng([latitude, longitude])
          .setPopupContent(
            `Lat: ${latitude.toFixed(6)}, Lng: ${longitude.toFixed(6)} (±${Math.round(accuracy)}m)`
          )
          .openPopup();
      }
    }

    const metros = calcularDistanciaMetros(
      latitude,
      longitude,
      DESTINO_OBJETIVO.lat,
      DESTINO_OBJETIVO.lng
    );
    setDistanciaDestino(Math.round(metros));

    const dentroDeRango = metros <= DESTINO_OBJETIVO.radioMetros;
    setLlegoDestino(dentroDeRango);

    if (dentroDeRango && dispararAlertaDestino) {
      activarVibracion();
    }
  };

  const activarVibracion = () => {
    if ("vibrate" in navigator) {
      // Patrón háptico: vibra 250ms, pausa 100ms, vibra 250ms
      navigator.vibrate([250, 100, 250]);
    }
  };

  const handleObtenerUbicacion = () => {
    setErrorMsg("");

    // Paso 1: Validar soporte en el navegador
    if (!("geolocation" in navigator)) {
      setErrorMsg("Este navegador no soporta la Geolocation API.");
      return;
    }

    setCargando(true);

    // Paso 2 y 3: Solicitar posición actual y extraer coordenadas
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCargando(false);
        actualizarMapaYEstado(pos, true);
      },
      (err) => {
        setCargando(false);
        setErrorMsg(interpretarErrorGeo(err));
      },
      geoOptions
    );
  };

  const handleToggleWatch = () => {
    setErrorMsg("");

    if (!("geolocation" in navigator)) {
      setErrorMsg("Este navegador no soporta la Geolocation API.");
      return;
    }

    if (rastreando) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setRastreando(false);
      return;
    }

    setRastreando(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        actualizarMapaYEstado(pos, true);
      },
      (err) => {
        setErrorMsg(interpretarErrorGeo(err));
        setRastreando(false);
      },
      geoOptions
    );
  };

  return (
    <main className="app-container">
      <h1>GeoPWA UTXJ — Geolocalización y Mapa</h1>
      <p>
        Integración de <code>Geolocation API</code>, <code>Leaflet</code>,{" "}
        <code>Vibration API</code> y soporte PWA.
      </p>

      <div className="controls">
        <button onClick={handleObtenerUbicacion} disabled={cargando}>
          {cargando ? "Obteniendo..." : "Obtener Ubicación"}
        </button>

        <button
          className={rastreando ? "danger" : "secondary"}
          onClick={handleToggleWatch}
        >
          {rastreando ? "Detener Rastreo (watchPosition)" : "Rastrear Movimiento"}
        </button>

        <button className="secondary" onClick={activarVibracion}>
          Probar Vibración
        </button>
      </div>

      <div className="status-box">
        <strong>Coordenadas: </strong>
        <span id="coordenadas">
          {coords
            ? `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)} (precisión ~${Math.round(coords.accuracy)} m)`
            : "Esperando coordenadas..."}
        </span>
        {distanciaDestino !== null && (
          <div style={{ marginTop: "0.4rem" }}>
            <strong>Distancia al destino ({DESTINO_OBJETIVO.lat}, {DESTINO_OBJETIVO.lng}): </strong>
            {distanciaDestino} m{" "}
            {llegoDestino && <span>— ¡Llegaste al destino!</span>}
          </div>
        )}
      </div>

      {errorMsg && <div className="error-box">{errorMsg}</div>}

      <div id="mapa" ref={mapContainerRef} />
    </main>
  );
}