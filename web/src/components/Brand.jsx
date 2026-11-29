// The adaptive logo: shelf icon + name, coloured by the system you're browsing (via CSS variables).
export default function Brand({ as: Tag = 'h1' }) {
  return (
    <Tag className="brand">
      <span className="brand-icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 30 30">
          <rect x="4" y="6" width="5" height="18" rx="1.5" fill="#fff" fillOpacity=".95" />
          <rect x="11" y="9" width="5" height="15" rx="1.5" fill="#fff" fillOpacity=".75" />
          <rect x="18" y="5" width="5" height="19" rx="1.5" fill="#fff" fillOpacity=".9" />
          <rect x="2" y="25" width="26" height="2.5" rx="1.2" fill="#fff" fillOpacity=".8" />
        </svg>
      </span>
      <span className="brand-name">Backlog Shelf</span>
    </Tag>
  );
}
