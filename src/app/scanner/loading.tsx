import { Camera } from "lucide-react";

export default function ScannerLoading() {
  return (
    <div className="checkin-app">
      <main className="checkin-main">
        <div className="checkin-card">
          <div className="scan-stage">
            <div className="scan-overlay">
              <Camera size={38} aria-hidden="true" />
              <p>Menyiapkan halaman scan...</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
