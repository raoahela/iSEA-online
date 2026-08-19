import React, { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';

const AnnotationCanvas = forwardRef(({
  videoRef,
  containerRef,
  annotations,
  currentClass,
  drawingMode,
  hoverSegmentMode,
  onAnnotationCreate,
  onAnnotationDelete,
}, ref) => {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState(null);
  const [currentRect, setCurrentRect] = useState(null);
  const [videoSize, setVideoSize] = useState({ width: 640, height: 480 });
  const [displayRect, setDisplayRect] = useState({ x: 0, y: 0, width: 640, height: 480 });

  useImperativeHandle(ref, () => ({
    toDataURL: (type, quality) => canvasRef.current?.toDataURL(type, quality),
    getContext: () => canvasRef.current?.getContext('2d'),
  }));

  // Calcula como o video esta sendo exibido dentro do container (letterbox)
  const calculateDisplayRect = () => {
    const container = containerRef?.current || canvasRef.current?.parentElement;
    if (!container || !videoSize.width || !videoSize.height) return;

    const containerRect = container.getBoundingClientRect();
    const containerW = containerRect.width;
    const containerH = containerRect.height;
    const videoAspect = videoSize.width / videoSize.height;
    const containerAspect = containerW / containerH;

    let drawW, drawH, offsetX, offsetY;
    if (containerAspect > videoAspect) {
      drawH = containerH;
      drawW = drawH * videoAspect;
      offsetX = (containerW - drawW) / 2;
      offsetY = 0;
    } else {
      drawW = containerW;
      drawH = drawW / videoAspect;
      offsetX = 0;
      offsetY = (containerH - drawH) / 2;
    }

    setDisplayRect({ x: offsetX, y: offsetY, width: drawW, height: drawH });
  };

  useEffect(() => {
    // Atualiza tamanho do video quando carrega
    const video = videoRef?.current;
    if (video) {
      const updateSize = () => {
        if (video.videoWidth && video.videoHeight) {
          setVideoSize({ width: video.videoWidth, height: video.videoHeight });
        }
      };
      video.addEventListener('loadedmetadata', updateSize);
      updateSize();
      return () => video.removeEventListener('loadedmetadata', updateSize);
    }
  }, [videoRef]);

  useEffect(() => {
    calculateDisplayRect();
    const handleResize = () => calculateDisplayRect();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [containerRef, videoSize]);

  // Converte coordenadas do canvas (pixels) para coordenadas do video original (pixels)
  const canvasToVideo = (canvasX, canvasY) => {
    const scaleX = videoSize.width / displayRect.width;
    const scaleY = videoSize.height / displayRect.height;
    return {
      x: (canvasX - displayRect.x) * scaleX,
      y: (canvasY - displayRect.y) * scaleY,
    };
  };

  // Converte coordenadas do video original (pixels) para coordenadas do canvas (pixels)
  const videoToCanvas = (videoX, videoY) => {
    const scaleX = displayRect.width / videoSize.width;
    const scaleY = displayRect.height / videoSize.height;
    return {
      x: videoX * scaleX + displayRect.x,
      y: videoY * scaleY + displayRect.y,
    };
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const container = containerRef?.current || canvas.parentElement;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Desenha anotacoes existentes
    annotations.forEach(ann => {
      const { x1, y1, x2, y2, class: className, color } = ann;
      const p1 = videoToCanvas(x1, y1);
      const p2 = videoToCanvas(x2, y2);

      ctx.strokeStyle = color || '#00ff00';
      ctx.lineWidth = 2;
      ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);

      // Label
      const text = className || 'Unknown';
      ctx.font = 'bold 12px Arial';
      const metrics = ctx.measureText(text);
      const textWidth = metrics.width + 10;
      const textHeight = 20;

      ctx.fillStyle = color || '#00ff00';
      ctx.fillRect(p1.x, p1.y - textHeight, textWidth, textHeight);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, p1.x + 5, p1.y - 5);
    });

    // Desenha retangulo atual sendo desenhado
    if (isDrawing && currentRect) {
      ctx.strokeStyle = '#ff0000';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(
        currentRect.x,
        currentRect.y,
        currentRect.width,
        currentRect.height
      );
      ctx.setLineDash([]);
    }
  };

  useEffect(() => {
    draw();
  }, [annotations, currentRect, isDrawing, displayRect, videoSize]);

  const getCanvasCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleMouseDown = (e) => {
    if (!drawingMode || !currentClass) return;
    const { x, y } = getCanvasCoords(e);
    setStartPoint({ x, y });
    setIsDrawing(true);
    setCurrentRect({ x, y, width: 0, height: 0 });
  };

  const handleMouseMove = (e) => {
    if (!isDrawing || !startPoint) return;
    const { x, y } = getCanvasCoords(e);
    setCurrentRect({
      x: Math.min(x, startPoint.x),
      y: Math.min(y, startPoint.y),
      width: Math.abs(x - startPoint.x),
      height: Math.abs(y - startPoint.y),
    });
  };

  const handleMouseUp = (e) => {
    if (!isDrawing || !startPoint || !currentRect) return;
    const { x, y } = getCanvasCoords(e);

    // Converte para coordenadas do video
    const p1 = canvasToVideo(Math.min(startPoint.x, x), Math.min(startPoint.y, y));
    const p2 = canvasToVideo(Math.max(startPoint.x, x), Math.max(startPoint.y, y));

    const minSize = 5; // pixels no espaco do video
    if (p2.x - p1.x > minSize && p2.y - p1.y > minSize) {
      onAnnotationCreate({
        x1: Math.round(Math.max(0, p1.x)),
        y1: Math.round(Math.max(0, p1.y)),
        x2: Math.round(Math.min(videoSize.width, p2.x)),
        y2: Math.round(Math.min(videoSize.height, p2.y)),
        class: currentClass,
        color: '#00ff00',
        type: 'manual',
        timestamp: new Date().toISOString(),
      });
    }

    setIsDrawing(false);
    setStartPoint(null);
    setCurrentRect(null);
  };

  const handleMouseLeave = () => {
    if (isDrawing) {
      setIsDrawing(false);
      setStartPoint(null);
      setCurrentRect(null);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: drawingMode ? 'auto' : 'none',
        cursor: drawingMode ? 'crosshair' : 'default',
        zIndex: 10,
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    />
  );
});

AnnotationCanvas.displayName = 'AnnotationCanvas';

export default AnnotationCanvas;