import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { projectsAPI, annotationsAPI, modelsAPI, detectionAPI, seafloorAPI } from '../../api/client';
import VideoControls from './VideoControls';
import AnnotationCanvas from './AnnotationCanvas';
import TaxonGrid from '../TaxonGrid/TaxonGrid';
import DetectionsDock from '../DetectionsDock/DetectionsDock';
import Toolbar from '../Tools/Toolbar';
import SeafloorTools from '../Tools/SeafloorTools';
import Logo from '../Common/Logo';
import ShortcutsHelp from '../Common/ShortcutsHelp';
import {
  Box,
  Paper,
  Grid,
  CircularProgress,
  Alert,
  Typography,
  Button,
  Divider,
  IconButton,
  Tooltip,
  AppBar,
  Toolbar as MuiToolbar,
  LinearProgress,
} from '@mui/material';
import { 
  ArrowBack, 
  Fullscreen, 
  FullscreenExit, 
  Download,
  CloudUpload,
} from '@mui/icons-material';

const VideoPlayer = () => {
  const { projectId } = useParams();
  const { user } = useAuth();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  // ========== ESTADOS DO VÍDEO ==========
  const [video, setVideo] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(0);
  const [fps, setFps] = useState(30);
  const [fullscreen, setFullscreen] = useState(false);
  const [videoLoadError, setVideoLoadError] = useState(null);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [videoKey, setVideoKey] = useState(Date.now());
  const [bufferProgress, setBufferProgress] = useState(0);

  // ========== ESTADOS DE ANOTAÇÃO ==========
  const [annotations, setAnnotations] = useState([]);
  const [currentClass, setCurrentClass] = useState('Peixe');
  const [drawingMode, setDrawingMode] = useState(false);
  const [hoverSegmentMode, setHoverSegmentMode] = useState(false);
  const [continuousDetection, setContinuousDetection] = useState(false);

  // ========== ESTADOS DE DETECÇÃO ==========
  const [detections, setDetections] = useState([]);
  const [detectionLoading, setDetectionLoading] = useState(false);

  // ========== ESTADOS DE SEAFLOOR ==========
  const [isCollecting, setIsCollecting] = useState(false);
  const [currentSeafloorClass, setCurrentSeafloorClass] = useState(null);
  const [currentSeafloorShortcut, setCurrentSeafloorShortcut] = useState(null);
  const [seafloorResult, setSeafloorResult] = useState(null);

  const canvasContainerRef = useRef(null);

  // ========== FUNÇÕES DE VÍDEO ==========
  const getVideoUrl = useCallback(() => {
    if (!video?.video_path) return null;
    const token = localStorage.getItem('access_token');
    if (!token) return null;
    const timestamp = Date.now();
    return `http://localhost:8000/projects/${projectId}/stream?token=${encodeURIComponent(token)}&t=${timestamp}`;
  }, [video?.video_path, projectId]);

  const loadProjectData = useCallback(async () => {
    try {
      setLoading(true);
      console.log('🔄 Carregando projeto:', projectId);
      
      const projectRes = await projectsAPI.get(projectId);
      console.log('✅ Projeto carregado:', projectRes.data);
      setVideo(projectRes.data);
      
      if (projectRes.data.video_path) {
        const url = getVideoUrl();
        setVideoUrl(url);
        setVideoKey(Date.now());
        setTotalFrames(100);
        setFps(30);
        setDuration(100 / 30);
        console.log('🎬 URL do vídeo:', url);
        
        if (videoRef.current) {
          videoRef.current.pause();
          videoRef.current.src = '';
          videoRef.current.load();
          setTimeout(() => {
            videoRef.current.src = url;
            videoRef.current.load();
          }, 100);
        }
      } else {
        setVideoUrl(null);
        setVideoLoaded(false);
      }
      
      try {
        const annotationsRes = await annotationsAPI.list(projectId);
        setAnnotations(annotationsRes.data || []);
      } catch (annErr) {
        console.warn('⚠️ Erro ao carregar anotações:', annErr);
      }
      
      setLoading(false);
    } catch (err) {
      console.error('❌ Erro detalhado:', err);
      setError('Failed to load project: ' + (err.response?.data?.detail || err.message));
      setLoading(false);
    }
  }, [projectId, getVideoUrl]);

  const loadDefaultModel = async () => {
    try {
      console.log('🔄 Carregando modelo padrão...');
      const response = await modelsAPI.loadDefault();
      console.log('✅ Modelo padrão carregado!', response.data);
    } catch (err) {
      console.warn('⚠️ Não foi possível carregar modelo padrão:', err);
    }
  };

  useEffect(() => {
    if (projectId) {
      loadProjectData();
    }
    loadDefaultModel();
  }, [projectId]);

  useEffect(() => {
    if (video?.video_path) {
      const url = getVideoUrl();
      setVideoUrl(url);
      setVideoKey(Date.now());
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.src = '';
        videoRef.current.load();
        setTimeout(() => {
          videoRef.current.src = url;
          videoRef.current.load();
        }, 100);
      }
    }
  }, [video?.video_path, getVideoUrl]);

  // ========== UPLOAD DE VÍDEO ==========
  const handleVideoUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const videoExtensions = ['.mp4', '.avi', '.mov', '.mkv', '.m4v', '.flv', '.wmv', '.webm'];
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!videoExtensions.includes(ext)) {
      alert('Formato de vídeo não suportado. Use: MP4, AVI, MOV, MKV, M4V, FLV, WMV ou WebM');
      return;
    }

    setUploadingVideo(true);
    setUploadProgress(0);
    setVideoLoaded(false);
    setVideoUrl(null);

    try {
      const response = await projectsAPI.uploadVideo(projectId, file, (progressEvent) => {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        setUploadProgress(percentCompleted);
        console.log(`📤 Upload: ${percentCompleted}%`);
      });
      
      console.log('✅ Vídeo enviado:', response.data);
      alert('Vídeo enviado com sucesso!');
      await loadProjectData();
      
      setTimeout(() => {
        if (videoRef.current) {
          const newUrl = getVideoUrl();
          if (newUrl) {
            videoRef.current.src = newUrl;
            videoRef.current.load();
          }
        }
      }, 500);
      
    } catch (err) {
      console.error('❌ Erro ao enviar vídeo:', err);
      alert('Erro ao enviar vídeo: ' + (err.response?.data?.detail || err.message));
    } finally {
      setUploadingVideo(false);
      setUploadProgress(0);
      event.target.value = '';
    }
  };

  // ========== CONTROLES ==========
  const togglePlay = () => {
    if (videoRef.current) {
      if (playing) {
        videoRef.current.pause();
        setPlaying(false);
      } else {
        videoRef.current.play()
          .then(() => setPlaying(true))
          .catch(err => {
            console.warn('⚠️ Erro ao reproduzir:', err.message);
            if (err.name === 'AbortError') {
              console.log('🔄 Tentando recarregar o vídeo...');
              const currentSrc = videoRef.current.src;
              videoRef.current.src = '';
              videoRef.current.src = currentSrc;
              videoRef.current.load();
              setTimeout(() => {
                videoRef.current.play().catch(e => console.warn('⚠️', e));
              }, 300);
            }
          });
      }
    }
  };

  const seekTo = (time) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
      setCurrentFrame(Math.floor(time * fps));
    }
  };

  const nextFrame = () => {
    const newTime = Math.min(currentTime + 1/fps, duration);
    seekTo(newTime);
  };

  const previousFrame = () => {
    const newTime = Math.max(currentTime - 1/fps, 0);
    seekTo(newTime);
  };

  const onTimeUpdate = () => {
    if (videoRef.current) {
      const time = videoRef.current.currentTime;
      setCurrentTime(time);
      setCurrentFrame(Math.floor(time * fps));
    }
  };

  // ========== ANOTAÇÕES ==========
  const handleAnnotationCreate = (annotation) => {
    setAnnotations([...annotations, { ...annotation, id: Date.now() }]);
  };

  const handleAnnotationDelete = (id) => {
    setAnnotations(annotations.filter(a => a.id !== id));
  };

  // ========== DETECÇÃO MANUAL ==========
  const runDetection = async () => {
    if (!videoRef.current) return;
    
    setDetectionLoading(true);
    try {
      const canvas = document.createElement('canvas');
      const video = videoRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      let imageData;
      try {
        imageData = canvas.toDataURL('image/jpeg', 0.8);
      } catch (err) {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(canvas, 0, 0);
        imageData = tempCanvas.toDataURL('image/jpeg', 0.8);
      }
      
      const response = await detectionAPI.detect(imageData, projectId);
      
      const newDetections = response.data.detections.map(d => ({
        id: Date.now() + Math.random(),
        class: d.class_name,
        confidence: d.confidence,
        x1: d.x1,
        y1: d.y1,
        x2: d.x2,
        y2: d.y2,
        timestamp: new Date().toISOString(),
        type: 'auto'
      }));
      
      if (newDetections.length > 0) {
        setDetections([...detections, ...newDetections]);
        newDetections.forEach(det => {
          handleAnnotationCreate({
            x1: det.x1,
            y1: det.y1,
            x2: det.x2,
            y2: det.y2,
            class: det.class,
            color: '#00ff00',
            type: 'auto',
            confidence: det.confidence,
            timestamp: new Date().toISOString()
          });
        });
        alert(`✅ ${newDetections.length} objetos detectados!`);
      } else {
        alert('⚠️ Nenhum objeto detectado');
      }
      
    } catch (err) {
      console.error('❌ Erro na detecção:', err);
      alert('Erro ao detectar objetos: ' + err.message);
    } finally {
      setDetectionLoading(false);
    }
  };

  // ========== DETECÇÃO SILENCIOSA ==========
  const runDetectionSilent = useCallback(async () => {
    if (!videoRef.current || detectionLoading) return;
    
    try {
      const canvas = document.createElement('canvas');
      const video = videoRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      let imageData;
      try {
        imageData = canvas.toDataURL('image/jpeg', 0.7);
      } catch (err) {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(canvas, 0, 0);
        imageData = tempCanvas.toDataURL('image/jpeg', 0.7);
      }
      
      const response = await detectionAPI.detect(imageData, projectId);
      
      if (response.data && response.data.detections && response.data.detections.length > 0) {
        const newDetections = response.data.detections.map(d => ({
          id: Date.now() + Math.random(),
          class: d.class_name,
          confidence: d.confidence,
          x1: d.x1,
          y1: d.y1,
          x2: d.x2,
          y2: d.y2,
          timestamp: new Date().toISOString(),
          type: 'auto'
        }));
        
        setDetections(prev => {
          const updated = [...prev, ...newDetections];
          console.log(`🎯 ${newDetections.length} novos objetos detectados (total: ${updated.length})`);
          return updated;
        });
        
        newDetections.forEach(det => {
          handleAnnotationCreate({
            x1: det.x1,
            y1: det.y1,
            x2: det.x2,
            y2: det.y2,
            class: det.class,
            color: '#00ff00',
            type: 'auto',
            confidence: det.confidence,
            timestamp: new Date().toISOString()
          });
        });
        
        setSeafloorResult({
          class_name: `🎯 ${newDetections.length} objetos`,
          confidence: 1.0,
          color: '#4caf50'
        });
        setTimeout(() => setSeafloorResult(null), 2000);
      }
      
    } catch (err) {
      console.debug('⚠️ Erro na detecção contínua:', err.message);
    }
  }, [videoRef, projectId, detectionLoading, handleAnnotationCreate]);

  // ========== DETECÇÃO CONTÍNUA - EFFECT ==========
  useEffect(() => {
    let intervalId = null;
    let frameCount = 0;

    if (continuousDetection && videoRef.current) {
      console.log('🎯 Detecção contínua ATIVADA');
      
      intervalId = setInterval(() => {
        if (videoRef.current && !videoRef.current.paused) {
          frameCount++;
          if (frameCount % 2 === 0) {
            runDetectionSilent();
          }
        }
      }, 1000);
    } else {
      console.log('⏹️ Detecção contínua DESATIVADA');
    }

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [continuousDetection, playing, runDetectionSilent]);

  // ========== TOGGLE DETECÇÃO CONTÍNUA ==========
  const toggleContinuousDetection = () => {
    setContinuousDetection(prev => !prev);
    console.log(`🎯 Detecção contínua: ${!continuousDetection ? 'ATIVADA' : 'DESATIVADA'}`);
  };

  // ========== SEAFLOOR ==========
  const handleSeafloorCollect = (className, shortcut) => {
    setCurrentSeafloorClass(className);
    setCurrentSeafloorShortcut(shortcut);
    setIsCollecting(true);
    setSeafloorResult(null);
    console.log(`📷 Coletando frames para: ${className} (${shortcut})`);
  };

  const handleSeafloorStop = () => {
    setIsCollecting(false);
    setCurrentSeafloorClass(null);
    alert('✅ Coleta finalizada!');
  };

  const handleSeafloorClassify = async () => {
    try {
      const canvas = document.createElement('canvas');
      const video = videoRef.current;
      if (!video) return null;
      
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = canvas.toDataURL('image/jpeg', 0.8);
      
      const response = await seafloorAPI.classify(imageData);
      setSeafloorResult(response.data);
      setTimeout(() => setSeafloorResult(null), 3000);
      return response.data;
    } catch (err) {
      console.error('❌ Erro na classificação:', err);
      alert('Erro ao classificar fundo. Verifique o modelo.');
      return null;
    }
  };

  const handleSeafloorTrain = async () => {
    try {
      await seafloorAPI.train('seafloor_training_data');
      alert('✅ Modelo treinado com sucesso!');
    } catch (err) {
      console.error('❌ Erro no treinamento:', err);
      alert('Erro ao treinar modelo.');
    }
  };

  // ========== EXPORT ==========
  const exportToBIIGLE = () => {
    alert('Export to BIIGLE - Implementar no backend');
  };

  // ========== FULLSCREEN ==========
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setFullscreen(true);
    } else {
      document.exitFullscreen();
      setFullscreen(false);
    }
  };

  // ========== ATALHOS DE TECLADO ==========
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 's' || e.key === 'S') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          if (isCollecting) {
            handleSeafloorStop();
          } else {
            handleSeafloorCollect('Sedimento', 'S');
          }
          return;
        }
      }
      if (e.key === 'f' || e.key === 'F') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          if (isCollecting) {
            handleSeafloorStop();
          } else {
            handleSeafloorCollect('Coral_Fragmento', 'F');
          }
          return;
        }
      }
      if (e.key === 'r' || e.key === 'R') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          if (isCollecting) {
            handleSeafloorStop();
          } else {
            handleSeafloorCollect('Recife_Coral', 'R');
          }
          return;
        }
      }
      if (e.key === 'S' && e.shiftKey) {
        e.preventDefault();
        handleSeafloorStop();
        return;
      }
      if (e.key === 'f' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleSeafloorClassify();
        return;
      }
      if (e.key === 'd' || e.key === 'D') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          runDetection();
          return;
        }
      }
      if (e.key === 't' || e.key === 'T') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          toggleContinuousDetection();
          return;
        }
      }
      if (e.key === 'm' || e.key === 'M') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          setDrawingMode(!drawingMode);
          return;
        }
      }
      if (e.key === 'a' || e.key === 'A') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          setHoverSegmentMode(!hoverSegmentMode);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCollecting, currentSeafloorClass, drawingMode, hoverSegmentMode, continuousDetection]);

  // ========== RENDER ==========
  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress size={60} />
      </Box>
    );
  }

  if (error) {
    return (
      <Box m={2}>
        <Alert severity="error">{error}</Alert>
        <Button variant="contained" sx={{ mt: 2 }} onClick={() => window.history.back()}>
          Voltar
        </Button>
      </Box>
    );
  }

  const hasVideo = video?.video_path && videoUrl;

  return (
    <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column', bgcolor: '#f0f2f5' }}>
      {/* TOP BAR */}
      <AppBar position="static" color="default" elevation={1} sx={{ bgcolor: 'white' }}>
        <MuiToolbar variant="dense" sx={{ minHeight: 56, px: 2 }}>
          <IconButton edge="start" onClick={() => window.history.back()} size="small">
            <ArrowBack />
          </IconButton>
          <Logo size={36} variant="icon" />
          <Typography variant="subtitle1" sx={{ ml: 2, flex: 1, fontWeight: 500 }}>
            {video?.name || 'Video Player'}
          </Typography>

          <Button
            variant="outlined"
            component="label"
            size="small"
            startIcon={<CloudUpload fontSize="small" />}
            disabled={uploadingVideo}
            sx={{ mr: 1, textTransform: 'none', fontSize: '0.7rem' }}
          >
            {uploadingVideo ? `${uploadProgress}%` : 'Trocar Vídeo'}
            <input type="file" hidden accept="video/*" onChange={handleVideoUpload} />
          </Button>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="caption" color="textSecondary">
              {user?.username}
            </Typography>
            <Divider orientation="vertical" flexItem />
            <ShortcutsHelp />
            <Tooltip title="Exportar para BIIGLE">
              <IconButton size="small" onClick={exportToBIIGLE}>
                <Download fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}>
              <IconButton size="small" onClick={toggleFullscreen}>
                {fullscreen ? <FullscreenExit fontSize="small" /> : <Fullscreen fontSize="small" />}
              </IconButton>
            </Tooltip>
          </Box>
        </MuiToolbar>
      </AppBar>

      {/* MAIN CONTENT */}
      <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden', p: 1, gap: 1 }}>
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <Paper
            ref={containerRef}
            elevation={2}
            sx={{
              flex: 1,
              position: 'relative',
              backgroundColor: '#1a1a1a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 2,
              overflow: 'hidden',
              minHeight: 400,
            }}
          >
            {hasVideo ? (
              <video
                key={videoKey}
                ref={videoRef}
                src={videoUrl}
                crossOrigin="anonymous"
                style={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                  backgroundColor: '#000',
                  display: 'block',
                }}
                onTimeUpdate={onTimeUpdate}
                onLoadedMetadata={() => {
                  if (videoRef.current) {
                    setDuration(videoRef.current.duration);
                    setFps(30);
                    setTotalFrames(Math.floor(videoRef.current.duration * 30));
                    setVideoLoadError(null);
                    setVideoLoaded(true);
                  }
                }}
                onProgress={() => {
                  if (videoRef.current && videoRef.current.duration) {
                    const buffered = videoRef.current.buffered;
                    if (buffered.length > 0) {
                      const bufferedEnd = buffered.end(buffered.length - 1);
                      const percent = Math.min((bufferedEnd / videoRef.current.duration) * 100, 100);
                      setBufferProgress(percent);
                    }
                  }
                }}
                onError={(e) => {
                  console.error('❌ Erro no vídeo:', e);
                  setVideoLoadError('Erro ao carregar o vídeo.');
                }}
                controls={false}
                autoPlay={false}
                playsInline
                preload="auto"
              />
            ) : (
              <Box sx={{ textAlign: 'center', color: 'white', p: 4 }}>
                <Typography variant="h3" sx={{ opacity: 0.3 }}>🎬</Typography>
                <Typography variant="h6" sx={{ opacity: 0.5 }}>Nenhum vídeo carregado</Typography>
                <Typography variant="body2" sx={{ opacity: 0.3 }}>Clique em "Trocar Vídeo" para fazer upload</Typography>
              </Box>
            )}

            {videoLoadError && (
              <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', bgcolor: 'rgba(0,0,0,0.8)', borderRadius: 2, p: 3, textAlign: 'center', maxWidth: 400, zIndex: 10 }}>
                <Typography variant="h6" color="error">⚠️ Erro no vídeo</Typography>
                <Typography variant="body2" color="white">{videoLoadError}</Typography>
                <Typography variant="caption" color="textSecondary" sx={{ mt: 1, display: 'block' }}>
                  Formatos suportados: MP4, M4V, AVI, MOV, MKV, WebM
                </Typography>
              </Box>
            )}

            {uploadingVideo && (
              <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', bgcolor: 'rgba(0,0,0,0.85)', borderRadius: 2, p: 3, textAlign: 'center', minWidth: 250, zIndex: 20 }}>
                <CircularProgress size={50} sx={{ mb: 2, color: '#4fc3f7' }} />
                <Typography variant="body2" color="white">Enviando vídeo...</Typography>
                <Typography variant="h6" color="#4fc3f7">{uploadProgress}%</Typography>
                <LinearProgress variant="determinate" value={uploadProgress} sx={{ height: 8, borderRadius: 4, bgcolor: 'rgba(255,255,255,0.1)', '& .MuiLinearProgress-bar': { bgcolor: '#4fc3f7' } }} />
              </Box>
            )}

            {detectionLoading && (
              <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', bgcolor: 'rgba(0,0,0,0.7)', borderRadius: 2, p: 2, zIndex: 15 }}>
                <CircularProgress size={40} />
                <Typography variant="caption" color="white" sx={{ display: 'block', mt: 1 }}>Detectando...</Typography>
              </Box>
            )}

            {seafloorResult && (
              <Box sx={{ position: 'absolute', top: 16, right: 16, zIndex: 20, bgcolor: 'rgba(0,0,0,0.8)', borderRadius: 2, p: 1, px: 2, border: '2px solid ' + (seafloorResult.color || '#1976d2') }}>
                <Typography variant="body2" sx={{ color: 'white' }}>🌊 {seafloorResult.class_name}: {Math.round(seafloorResult.confidence * 100)}%</Typography>
              </Box>
            )}

            <Toolbar
              onLoadVideo={handleVideoUpload}
              onToggleLive={() => {}}
              onToggleDetection={toggleContinuousDetection}
              onDetectFrame={runDetection}
              onToggleAnnotation={() => setDrawingMode(!drawingMode)}
              onToggleSAM={() => setHoverSegmentMode(!hoverSegmentMode)}
              onSaveAnnotations={() => {}}
              onExportBIIGLE={exportToBIIGLE}
              detectionActive={continuousDetection}
              drawingActive={drawingMode}
              samActive={hoverSegmentMode}
              uploadingVideo={uploadingVideo}
            />

            <SeafloorTools
              onClassify={handleSeafloorClassify}
              onCollect={handleSeafloorCollect}
              onStopCollect={handleSeafloorStop}
              onTrain={handleSeafloorTrain}
              isCollecting={isCollecting}
              currentClass={currentSeafloorClass}
              currentShortcut={currentSeafloorShortcut}
              result={seafloorResult}
            />

            <AnnotationCanvas
              ref={canvasRef}
              videoRef={videoRef}
              containerRef={canvasContainerRef}
              annotations={annotations}
              currentClass={currentClass}
              drawingMode={drawingMode}
              hoverSegmentMode={hoverSegmentMode}
              onAnnotationCreate={handleAnnotationCreate}
              onAnnotationDelete={handleAnnotationDelete}
            />
          </Paper>

          <VideoControls
            playing={playing}
            currentTime={currentTime}
            duration={duration}
            currentFrame={currentFrame}
            totalFrames={totalFrames}
            onPlayToggle={togglePlay}
            onSeek={seekTo}
            onNextFrame={nextFrame}
            onPreviousFrame={previousFrame}
          />
        </Box>

        <Box sx={{ width: 280, display: 'flex', flexDirection: 'column', gap: 1, flexShrink: 0 }}>
          <Paper sx={{ flex: 1, overflow: 'auto', p: 1, borderRadius: 2 }}>
            <TaxonGrid currentClass={currentClass} onClassSelect={setCurrentClass} />
          </Paper>
          <Paper sx={{ flex: 1, overflow: 'auto', p: 1, borderRadius: 2, minHeight: 200 }}>
            <DetectionsDock detections={detections} annotations={annotations} onDelete={handleAnnotationDelete} />
          </Paper>
        </Box>
      </Box>

      <Box sx={{ px: 2, py: 0.5, bgcolor: 'white', borderTop: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', color: 'text.secondary' }}>
        <Box sx={{ display: 'flex', gap: 3 }}>
          <span>🔴 {playing ? 'Reproduzindo' : 'Pausado'}</span>
          <span>📹 {video?.name || 'Nenhum vídeo'}</span>
          <span>📊 FPS: {fps}</span>
          <span>📥 Buffer: {bufferProgress.toFixed(0)}%</span>
          {hasVideo && <span>📁 {video?.video_path?.split('/').pop() || 'Vídeo'}</span>}
          <span>📊 {detections.length} detecções</span>
        </Box>
        <Box sx={{ display: 'flex', gap: 3 }}>
          <span>✏️ {drawingMode ? 'Anotação ativa' : 'Anotação inativa'}</span>
          <span>🎯 {continuousDetection ? '🟢 Detecção ativa' : 'Detecção manual'}</span>
          <span>🌊 {isCollecting ? 'Coletando' : 'Fundo'}</span>
          {isCollecting && currentSeafloorClass && (
            <span style={{ color: '#ff9800' }}>{currentSeafloorShortcut} - {currentSeafloorClass}</span>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default VideoPlayer;