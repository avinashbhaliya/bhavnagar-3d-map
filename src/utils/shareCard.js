/**
 * Generates a 1080x1920 vertical Instagram Story / WhatsApp poster
 * featuring a live 3D map screenshot, @handle, and Taluka name.
 */
export function generateStoryPoster({ canvasDataUrl, handle, talukaName, lang }) {
  return new Promise((resolve) => {
    const out = document.createElement('canvas');
    out.width = 1080;
    out.height = 1920;
    const ctx = out.getContext('2d');

    const img = new Image();
    img.onload = () => {
      // Background gradient
      const bg = ctx.createLinearGradient(0, 0, 0, 1920);
      bg.addColorStop(0, '#071923');
      bg.addColorStop(1, '#0f2d3f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1920);

      // Title (safe maxWidth so it never clips in portrait)
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffcf5a';
      ctx.font = '800 66px "Plus Jakarta Sans", "Baloo Bhai 2", sans-serif';
      ctx.fillText(lang === 'gu' ? 'ભાવનગર જિલ્લો 3D 🗺️' : 'Bhavnagar 3D Map 🗺️', 540, 140, 960);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 34px "Plus Jakarta Sans", "Baloo Bhai 2", sans-serif';
      ctx.fillText(
        lang === 'gu' ? 'મારું ઘર ભાવનગરના 3D નકશામાં!' : 'My House on Bhavnagar 3D Map!',
        540,
        205,
        960
      );

      // Centered Cropped 3D Map Frame
      const fw = 920;
      const fh = 1080;
      const fx = 80;
      const fy = 260;
      const imgAspect = img.width / img.height;
      const frameAspect = fw / fh;
      let sx = 0,
        sy = 0,
        sw = img.width,
        sh = img.height;
      if (imgAspect > frameAspect) {
        sw = img.height * frameAspect;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / frameAspect;
        sy = (img.height - sh) / 2;
      }

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, fh, 36);
      ctx.clip();
      ctx.drawImage(img, sx, sy, sw, sh, fx, fy, fw, fh);
      ctx.restore();

      ctx.strokeStyle = '#ffcf5a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, fh, 36);
      ctx.stroke();

      // Citizen Badge
      ctx.fillStyle = '#fbcfe8';
      ctx.font = '800 58px "Plus Jakarta Sans", "Baloo Bhai 2", sans-serif';
      ctx.fillText(`🏠 ${handle || '@bhavnagar_citizen'}`, 540, 1470, 960);

      ctx.fillStyle = '#6ee7b7';
      ctx.font = '700 44px "Plus Jakarta Sans", "Baloo Bhai 2", sans-serif';
      ctx.fillText(`📍 ${talukaName || 'Bhavnagar'}`, 540, 1550, 960);

      ctx.fillStyle = '#ffcf5a';
      ctx.font = '700 32px "Plus Jakarta Sans", "Baloo Bhai 2", sans-serif';
      ctx.fillText('તમારું ઘર બનાવો 👉 bhavnagar-3d-map.vercel.app', 540, 1685, 960);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 28px "Plus Jakarta Sans", "Baloo Bhai 2", sans-serif';
      ctx.fillText('જય ભવાની · સૌરાષ્ટ્ર, ગુજરાત 🙏', 540, 1765, 960);

      out.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92);
    };
    img.src = canvasDataUrl;
  });
}
