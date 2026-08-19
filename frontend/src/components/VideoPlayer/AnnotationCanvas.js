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
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useImperativeHandle(ref, () => ({
    toDataURL: (type, quality) => canvasRef.current?.toDataURL(type, quality),
    getContext: () => canvasRef.current?.getContext('2d'),
  }));

  useEffect(() => {
    const updateSize = () => {
      const container = containerRef?.current || canvasRef.current?.parentElement;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      setScale(1);
      setOffset({ x: 0, y: 0 });
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [containerRef]);

  const draw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.parentElement.getBoundingClientRect();

    canvas.width = rect.width;
    canvas.height = rect.height;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    annotations.forEach(ann => {
      const { x1, y1, x2, y2, class: className, color } = ann;
      
      const scaledX1 = x1 * scale + offset.x;
      const scaledY1 = y1 * scale + offset.y;
      const scaledX2 = x2 * scale + offset.x;
      const scaledY2 = y2 * scale + offset.y;

      ctx.strokeStyle = color || '#00ff00';
      ctx.lineWidth = 2;
      ctx.strokeRect(scaledX1, scaledY1, scaledX2 - scaledX1, scaledY2 - scaledY1);

      ctx.fillStyle = 'rgba(0, 255, 0, 0.3)';
      const text = className || 'Unknown';
      const metrics = ctx.measureText(text);
      const textWidth = metrics.width + 10;
      const textHeight = 20;
      
      ctx.fillRect(scaledX1, scaledY1 - textHeight, textWidth, textHeight);
      ctx.fillStyle = '#ffffff';
      ctx.font = '12px Arial';
      ctx.fillText(text, scaledX1 + 5, scaledY1 - 5);
    });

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
  }, [annotations, currentRect, isDrawing, scale, offset]);

  const handleMouseDown = (e) => {
    if (!drawingMode || !currentClass) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left - offset.x) / scale;
    const y = (e.clientY - rect.top - offset.y) / scale;

    setStartPoint({ x, y });
    setIsDrawing(true);
    setCurrentRect({ x: e.clientX - rect.left, y: e.clientY - rect.top, width: 0, height: 0 });
  };

  const handleMouseMove = (e) => {
    if (!isDrawing || !startPoint) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;

    setCurrentRect({
      x: Math.min(currentX, currentRect?.x || currentX),
      y: Math.min(currentY, currentRect?.y || currentY),
      width: Math.abs(currentX - (currentRect?.x || currentX)),
      height: Math.abs(currentY - (currentRect?.y || currentY)),
    });
  };

  const handleMouseUp = (e) => {
    if (!isDrawing || !startPoint || !currentRect) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x1 = Math.min(startPoint.x, (e.clientX - rect.left - offset.x) / scale);
    const y1 = Math.min(startPoint.y, (e.clientY - rect.top - offset.y) / scale);
    const x2 = Math.max(startPoint.x, (e.clientX - rect.left - offset.x) / scale);
    const y2 = Math.max(startPoint.y, (e.clientY - rect.top - offset.y) / scale);

    const minSize = 10;
    if (x2 - x1 > minSize && y2 - y1 > minSize) {
      onAnnotationCreate({
        x1: Math.round(x1),
        y1: Math.round(y1),
        x2: Math.round(x2),
        y2: Math.round(y2),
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
        pointerEvents: drawingMode || hoverSegmentMode ? 'auto' : 'none',
        cursor: drawingMode ? 'crosshair' : hoverSegmentMode ? 'pointer' : 'default',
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