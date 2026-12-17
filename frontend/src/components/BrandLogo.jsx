export function BrandLogo({ size = 38, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="15" fill="#1B498B" />
      <path
        d="M21.5 23.5C18.2 23.5 16 21.1 16 18.2C16 15.6 17.9 13.5 20.5 13.1C22 9.8 26.5 8 32 8C37.5 8 42 9.8 43.5 13.1C46.1 13.5 48 15.6 48 18.2C48 21.1 45.8 23.5 42.5 23.5H21.5Z"
        fill="#F4BA2A"
      />
      <rect x="21.5" y="21.5" width="21" height="5.5" rx="1.6" fill="#DC960E" />
      <path
        d="M27.5 22.8V25.7M32 22.8V25.7M36.5 22.8V25.7"
        stroke="#F4BA2A"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M11 32.5C11 30.8 12.3 29.5 14 29.5H26.4C29.4 29.5 31.3 31.1 32 33.4C32.7 31.1 34.6 29.5 37.6 29.5H50C51.7 29.5 53 30.8 53 32.5V49.5C53 51.2 51.7 52.5 50 52.5H37.2C34.4 52.5 32.7 53.6 32 55.2C31.3 53.6 29.6 52.5 26.8 52.5H14C12.3 52.5 11 51.2 11 49.5V32.5Z"
        fill="#FFFDF8"
      />
      <path
        d="M32 33.8V53.6"
        stroke="#1B498B"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M16.8 36.8H26.4"
        stroke="#89A4CE"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M16.8 42H25.2"
        stroke="#AFC2DF"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M16.8 47.2H22.8"
        stroke="#AFC2DF"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M38.8 29.5H47V46.8L42.9 43.3L38.8 46.8V29.5Z" fill="#C9332B" />
    </svg>
  );
}
