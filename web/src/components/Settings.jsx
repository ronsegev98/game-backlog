import { getConnection } from '../store.js';

export default function Settings({ syncing, onImport, onSync, onDisconnect, onClose }) {
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal glass settings-modal" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <h2>Settings</h2>
        <p className="muted small">Library: {getConnection().repo}</p>

        <h3>Import</h3>
        <p className="muted small">Runs on GitHub; new games and covers appear over the next few minutes.</p>
        <div className="settings-actions">
          <button onClick={() => onImport('steam')}>Import Steam</button>
          <button onClick={() => onImport('psn')}>Import PlayStation</button>
        </div>

        <h3>Covers and details</h3>
        <div className="settings-actions">
          <button onClick={onSync}>{syncing ? 'Sync running…' : 'Fetch missing details now'}</button>
        </div>
        <p className="muted small">Steam and PlayStation playtimes also refresh automatically once a day.</p>

        <h3>This device</h3>
        <div className="settings-actions">
          <button className="danger" onClick={onDisconnect}>Disconnect</button>
        </div>
        <p className="muted small">Removes the token from this device. Your library stays safe on GitHub.</p>
      </div>
    </div>
  );
}
