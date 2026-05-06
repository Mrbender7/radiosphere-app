import { useState, useEffect } from 'react';
import { AlertCircle, Download, X } from 'lucide-react';
import { Browser } from '@capacitor/browser';
import shibaOk from '@/assets/shiba-ok.png';

// VERSION ACTUELLE DE L'APP (À incrémenter manuellement ici avant chaque déploiement Play Store)
const CURRENT_APP_VERSION = "1.3.0";

interface VersionInfo {
  latestVersion: string;
  releaseNotes?: string;
  forceUpdate?: boolean;
}

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.fhm.radiosphere";

export const UpdateModal = () => {
  const [isUpdateAvailable, setIsUpdateAvailable] = useState(false);
  const [updateData, setUpdateData] = useState<VersionInfo | null>(null);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    // Reset dismissal so the modal shows again on next mount
    try { sessionStorage.removeItem('updateModalDismissed'); } catch {}

    const checkForUpdates = async () => {
      try {
        // Timestamp pour éviter le cache navigateur
        const response = await fetch(`/version.json?t=${new Date().getTime()}`);
        if (!response.ok) return;

        const data: VersionInfo = await response.json();

        // Comparaison numérique des versions (ex: "1.4.0" > "1.3.0")
        if (
          data.latestVersion.localeCompare(CURRENT_APP_VERSION, undefined, {
            numeric: true,
            sensitivity: 'base',
          }) > 0
        ) {
          setUpdateData(data);
          setIsUpdateAvailable(true);
        }
      } catch (error) {
        console.error("Erreur lors de la vérification des mises à jour:", error);
      }
    };

    checkForUpdates();
  }, []);

  const handleDismiss = () => {
    sessionStorage.setItem('updateModalDismissed', 'true');
    setIsVisible(false);
  };

  const handleUpdate = async () => {
    try {
      await Browser.open({ url: PLAY_STORE_URL });
    } catch {
      window.open(PLAY_STORE_URL, '_blank', 'noopener,noreferrer');
    }
    if (!updateData?.forceUpdate) handleDismiss();
  };

  if (!isUpdateAvailable || !isVisible) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md bg-background border border-primary/30 rounded-2xl p-6 flex flex-col items-center shadow-2xl animate-in fade-in zoom-in-95 duration-300 overflow-hidden">
        <img
          src={shibaOk}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -top-6 -left-6 w-40 h-40 opacity-25 z-0"
        />
        <div className="relative z-10 w-full flex flex-col items-center">
        {!updateData?.forceUpdate && (
          <button
            onClick={handleDismiss}
            className="absolute top-4 right-4 text-foreground/50 hover:text-foreground transition-colors"
            aria-label="Fermer"
          >
            <X size={24} />
          </button>
        )}

        <div className="w-16 h-16 mb-4 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
          <AlertCircle size={32} className="text-primary" />
        </div>

        <h2 className="text-2xl font-bold text-foreground mb-2 text-center">
          Mise à jour disponible !
        </h2>




        <button
          onClick={handleUpdate}
          className="w-full py-3 px-4 bg-gradient-to-r from-primary to-accent hover:opacity-90 text-primary-foreground font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
        >
          <Download size={20} />
          Mettre à jour
        </button>

        {!updateData?.forceUpdate && (
          <button
            onClick={handleDismiss}
            className="mt-4 text-sm text-foreground/50 hover:text-foreground transition-colors"
          >
            Plus tard
          </button>
        )}
        </div>
      </div>
    </div>
  );
};

export default UpdateModal;
