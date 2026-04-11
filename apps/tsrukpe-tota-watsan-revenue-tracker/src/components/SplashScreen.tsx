import { useState, useEffect } from 'react';

const SPLASH_IMAGE = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/uXGXtrpx7jsuZ9eeRsAkSA/pasted-image-1782309562856-4cito83i.jpeg';

export default function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFading(true), 2500);
    const remove = setTimeout(() => setVisible(false), 3000);
    return () => { clearTimeout(timer); clearTimeout(remove); };
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#dceefb]"
      style={{
        opacity: fading ? 0 : 1,
        transition: 'opacity 0.5s ease-out',
        pointerEvents: fading ? 'none' : 'auto',
      }}
    >
      <img
        src={SPLASH_IMAGE}
        alt="Tsrukpe-Tota WATSAN"
        className="max-w-[85vw] max-h-[70vh] object-contain drop-shadow-xl"
      />
    </div>
  );
}
