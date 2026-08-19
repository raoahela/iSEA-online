import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ============== AUTH API ==============
export const authAPI = {
  register: (data) => api.post('/users/register', data),
  login: (data) => api.post('/users/login', data),
  me: () => api.get('/users/me'),
  update: (data) => api.put('/users/me', data),
  changePassword: (data) => api.post('/users/me/change-password', data),
};

// ============== PROJECTS API ==============
export const projectsAPI = {
  list: () => api.get('/projects/'),
  create: (data) => api.post('/projects/', data),
  get: (id) => api.get('/projects/' + id + '/'),
  update: (id, data) => api.put('/projects/' + id + '/', data),
  delete: (id) => api.delete('/projects/' + id + '/'),
  uploadVideo: (id, video, onProgress) => {
    const formData = new FormData();
    formData.append('video', video);
    return api.post('/projects/' + id + '/upload-video/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 0,
      onUploadProgress: onProgress,
    });
  },
  getFrames: (id) => api.get('/projects/' + id + '/frames/'),
  getFrameImage: (id, frameNumber) => {
    return api.get('/projects/' + id + '/frame/' + frameNumber + '/image/', { responseType: 'blob' });
  },
  exportBIIGLE: (id) => {
    return api.post('/projects/' + id + '/export/biigle/');
  },
};

// ============== ANNOTATIONS API ==============
export const annotationsAPI = {
  list: (projectId) => api.get('/annotations/project/' + projectId + '/'),
  create: (data) => api.post('/annotations/', data),
  update: (id, data) => api.put('/annotations/' + id + '/', data),
  delete: (id) => api.delete('/annotations/' + id + '/'),
  get: (id) => api.get('/annotations/' + id + '/'),
};

// ============== MODELS API ==============
export const modelsAPI = {
  getClasses: () => api.get('/models/classes/'),
  load: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/models/load', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  loadDefault: () => api.post('/models/load-default/'),
  list: () => api.get('/models/'),
};

// ============== DETECTION API ==============
export const detectionAPI = {
  detect: (image, projectId, confidence = 0.5) => {
    return api.post('/detection/detect', {
      image: image,
      project_id: projectId,
      confidence: confidence
    });
  },
};

// ============== SEAFLOOR API ==============
export const seafloorAPI = {
  classify: (image) => {
    return api.post('/seafloor/classify', { image: image });
  },
  train: (dataDir) => {
    return api.post('/seafloor/train', { data_dir: dataDir || 'seafloor_training_data' });
  },
};

// ============== SAM2 API ==============
export const sam2API = {
  segment: (image, prompts, promptType = 'points', frameNumber = 0) => {
    return api.post('/sam2/segment', {
      image: image,
      prompts: prompts,
      prompt_type: promptType,
      frame_number: frameNumber
    });
  },
};

// ============== EXPORT API ==============
export const exportAPI = {
  toBIIGLE: (data) => api.post('/export/biigle/', data),
  toBIIGLECSV: (data) => api.post('/export/biigle/csv/', data),
  history: (projectId) => api.get('/export/history/?project_id=' + projectId),
  download: (filename) => api.get('/export/download/' + filename + '/', { responseType: 'blob' }),
};

export default api;