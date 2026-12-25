export default function VideoPage() {
  return (
    <div className="video-page">
      <p className="eyebrow">Vídeo promocional</p>
      <h1>Voo de drone sobre o Wake Park de Setúbal</h1>
      <p className="lede">
        Filme completo, cerca de 1 minuto, com a envolvente real da Herdade das Santas: Serra da Arrábida,
        Estuário do Rio Sado e o parque.
      </p>
      <video
        className="video-page-player"
        controls
        playsInline
        preload="metadata"
        poster="/api/explore3d/vista-aerea-global.webp?v=5"
        src="/api/explore3d/wakepark-drone-promo.mp4?v=5"
      />
      <p className="small">O vídeo só é servido depois de uma sessão válida no portal.</p>
      <a className="btn" href="/api/explore3d/wakepark-drone-promo.mp4?v=5" download="wakepark-drone-promo.mp4">
        Descarregar vídeo (MP4)
      </a>
    </div>
  );
}
