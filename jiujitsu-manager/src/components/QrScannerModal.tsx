import React, { useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera } from 'lucide-react';

interface QrScannerModalProps {
  onScanSuccess: (decodedText: string) => void;
  onClose: () => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({ onScanSuccess, onClose }) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedRef = useRef<{ token: string; time: number }>({ token: '', time: 0 });

  useEffect(() => {
    const regionId = 'qr-reader-container';
    const html5QrCode = new Html5Qrcode(regionId);
    scannerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: 'environment' }, // Prioriza a câmera traseira no celular
        {
          fps: 10,
          qrbox: { width: 230, height: 230 },
        },
        (decodedText) => {
          const now = Date.now();
          // Evita disparar 10 vezes seguidas enquanto o aluno afasta o celular
          if (
            decodedText === lastScannedRef.current.token &&
            now - lastScannedRef.current.time < 3500
          ) {
            return;
          }
          lastScannedRef.current = { token: decodedText, time: now };
          onScanSuccess(decodedText.trim());
        },
        () => {
          // Ignora frames sem QR Code visível
        }
      )
      .catch((err) => {
        console.error('Erro ao iniciar câmera:', err);
      });

    return () => {
      if (scannerRef.current?.isScanning) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current?.clear())
          .catch(() => {});
      }
    };
  }, [onScanSuccess]);

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="bg-zinc-950 text-white border border-blue-500/40 rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/40 text-sky-400 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black">Leitor de Passaporte QR</h3>
              <p className="text-[11px] text-zinc-400">Aponte para o QR Code do atleta</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-900"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Área da Câmera */}
        <div className="overflow-hidden rounded-2xl border-2 border-blue-600/60 bg-black">
          <div id="qr-reader-container" className="w-full" />
        </div>

        <p className="text-center text-xs text-zinc-400">
          O check-in é registrado automaticamente ao detectar o código
        </p>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 font-bold text-sm transition"
        >
          Fechar Câmera
        </button>
      </div>
    </div>
  );
};