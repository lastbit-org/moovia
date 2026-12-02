import { useState, type ImgHTMLAttributes } from "react";

interface ImgProps extends ImgHTMLAttributes<HTMLImageElement> {
  fallback?: string;
}

/** Imagem com lazy-load, fade-in ao carregar e fallback em caso de erro. */
export function Img({ className = "", fallback, src, onLoad, onError, loading = "lazy", ...rest }: ImgProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const finalSrc = failed && fallback ? fallback : src;

  if (!finalSrc) return null;

  return (
    <img
      {...rest}
      src={finalSrc}
      srcSet={failed ? undefined : rest.srcSet}
      loading={loading}
      decoding="async"
      className={`img ${loaded ? "is-loaded" : ""} ${className}`}
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
      onError={(e) => {
        if (!failed) setFailed(true);
        setLoaded(true);
        onError?.(e);
      }}
    />
  );
}
