import Link from "next/link";

export function Orbit() {
  return (
    <svg className="orbit" viewBox="-24 -24 48 48" aria-hidden="true">
      <g transform="rotate(-32)" fill="none" stroke="currentColor">
        <circle r="16" strokeWidth="5" />
        <ellipse rx="23" ry="8" strokeWidth="2.6" />
        <circle r="4" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}
export function Brand() {
  return (
    <Link className="logo" href="/" aria-label="VOID home">
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <path fill="currentColor" d="M0 3H9L20 28 31 3H40L25 37H15Z" />
      </svg>
      <Orbit />
      <svg viewBox="0 0 48 40" aria-hidden="true">
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M1 3H9V37H1ZM15 3H29C54 3 54 37 29 37H15ZM23 10V30H29C43 30 43 10 29 10Z"
        />
      </svg>
    </Link>
  );
}
