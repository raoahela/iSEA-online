"""
Seafloor Classifier - Adaptado do iSEA Desktop para Web Backend
Classificador de fundo marinho com suporte a treinamento dinamico.
"""

import os
import json
import pickle
import base64
import cv2
import numpy as np
from pathlib import Path
from collections import Counter
from datetime import datetime

# Tentar importar sklearn, mas ter fallback se nao estiver instalado
try:
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.preprocessing import StandardScaler
    from sklearn.model_selection import train_test_split
    from sklearn.metrics import classification_report
    HAS_SKLEARN = True
except ImportError:
    HAS_SKLEARN = False


class SeafloorClassifier:
    """Classificador de fundo marinho adaptado do iSEA Desktop."""

    # Cores oficiais (mesmas do desktop)
    FIXED_CLASSES = {
        "S": "Sedimento",
        "F": "Coral_Fragmento",
        "R": "Recife_Coral",
    }

    FIXED_COLORS = {
        "Sedimento": "#941363",
        "Sediment": "#941363",
        "Coral_Fragmento": "#0E7607",
        "Coral Fragment": "#0E7607",
        "Recife_Coral": "#1F00D1",
        "Coral Reef": "#1F00D1",
    }

    def __init__(self, n_clusters=3, normalize_colors=False, fast_mode=True,
                 language="pt", custom_classes=None):
        self.n_clusters = n_clusters
        self.normalize_colors = normalize_colors
        self.fast_mode = fast_mode
        self.language = language
        self.custom_classes = custom_classes or []
        self.model = None
        self.scaler = None
        self.class_names = []
        self.class_colors = dict(self.FIXED_COLORS)
        self.trained = False
        self._class_to_idx = {}
        self._idx_to_class = {}

        # Inicializar com classes fixas + custom
        self._init_classes()

    def _init_classes(self):
        """Inicializa lista de classes e mapeamentos."""
        self.class_names = []
        seen = set()
        for _, name in self.FIXED_CLASSES.items():
            if name not in seen:
                self.class_names.append(name)
                seen.add(name)
        for name in self.custom_classes:
            if name not in seen:
                self.class_names.append(name)
                seen.add(name)
        self._class_to_idx = {name: i for i, name in enumerate(self.class_names)}
        self._idx_to_class = {i: name for i, name in enumerate(self.class_names)}

    def has_trained_model(self):
        """Retorna True se existe um modelo treinado carregado."""
        return self.model is not None and self.trained

    def _extract_features(self, image):
        """Extrai features de cor e textura da imagem."""
        if image is None:
            return None

        # Converter para RGB se necessario
        if len(image.shape) == 2:
            img = cv2.cvtColor(image, cv2.COLOR_GRAY2RGB)
        elif image.shape[2] == 4:
            img = cv2.cvtColor(image, cv2.COLOR_BGRA2RGB)
        elif image.shape[2] == 3:
            img = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        else:
            img = image

        # Redimensionar para processamento rapido
        if self.fast_mode:
            img = cv2.resize(img, (64, 64))
        else:
            img = cv2.resize(img, (128, 128))

        features = []

        # Features de cor (medias e desvios por canal)
        for i in range(3):
            channel = img[:, :, i].astype(np.float32)
            features.extend([
                np.mean(channel),
                np.std(channel),
                np.percentile(channel, 25),
                np.percentile(channel, 75),
            ])

        # Histograma de cor (simplificado)
        for i in range(3):
            hist = cv2.calcHist([img], [i], None, [8], [0, 256]).flatten()
            hist = hist / (hist.sum() + 1e-7)
            features.extend(hist.tolist())

        # Features de textura (LBP simplificado)
        gray = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY)
        features.append(np.mean(gray))
        features.append(np.std(gray))

        # Gradiente medio
        sobelx = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
        sobely = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
        features.append(np.mean(np.sqrt(sobelx**2 + sobely**2)))

        return np.array(features, dtype=np.float32)

    def train_from_collected_data(self, data_dir, min_samples_per_class=5, parent_widget=None):
        """Treina o classificador a partir de frames coletados.

        Args:
            data_dir: Diretorio com subpastas por classe
            min_samples_per_class: Minimo de amostras por classe
        """
        if not HAS_SKLEARN:
            raise ImportError("scikit-learn nao esta instalado. Instale com: pip install scikit-learn")

        data_dir = Path(data_dir)
        if not data_dir.exists():
            raise FileNotFoundError(f"Diretorio nao encontrado: {data_dir}")

        # Coletar imagens por classe
        X = []
        y = []
        class_counts = Counter()

        for class_dir in sorted(data_dir.iterdir()):
            if not class_dir.is_dir():
                continue
            class_name = class_dir.name
            images = list(class_dir.glob("*.jpg")) + list(class_dir.glob("*.png"))
            if len(images) < min_samples_per_class:
                continue

            for img_path in images:
                img = cv2.imread(str(img_path))
                if img is None:
                    continue
                feat = self._extract_features(img)
                if feat is not None:
                    X.append(feat)
                    y.append(class_name)
                    class_counts[class_name] += 1

        if len(X) == 0:
            raise ValueError("Nenhuma imagem valida encontrada para treinamento")

        if len(class_counts) < 2:
            raise ValueError(f"Apenas {len(class_counts)} classe(s) com dados suficientes. Sao necessarias pelo menos 2.")

        # Atualizar classes
        self.class_names = sorted(class_counts.keys())
        self._class_to_idx = {name: i for i, name in enumerate(self.class_names)}
        self._idx_to_class = {i: name for i, name in enumerate(self.class_names)}

        # Gerar cores para classes customizadas
        for i, name in enumerate(self.class_names):
            if name not in self.class_colors:
                hue = (i * 137) % 360
                self.class_colors[name] = f"#{hue:02x}{(200 + i*20)%255:02x}{(100 + i*50)%255:02x}"

        X = np.array(X)
        y_idx = np.array([self._class_to_idx[label] for label in y])

        # Split treino/validacao
        if len(X) > 20:
            X_train, X_val, y_train, y_val = train_test_split(
                X, y_idx, test_size=0.2, random_state=42, stratify=y_idx
            )
        else:
            X_train, y_train = X, y_idx
            X_val, y_val = None, None

        # Normalizar
        self.scaler = StandardScaler()
        X_train_scaled = self.scaler.fit_transform(X_train)

        # Treinar modelo
        self.model = RandomForestClassifier(
            n_estimators=100,
            max_depth=15,
            min_samples_split=2,
            random_state=42,
            n_jobs=-1
        )
        self.model.fit(X_train_scaled, y_train)

        # Validacao
        if X_val is not None:
            X_val_scaled = self.scaler.transform(X_val)
            val_score = self.model.score(X_val_scaled, y_val)
            print(f"Acuracia de validacao: {val_score:.3f}")

        self.trained = True

        # Salvar modelo
        model_path = data_dir / "seafloor_model.pt"
        config_path = data_dir / "classifier_config.json"

        with open(model_path, 'wb') as f:
            pickle.dump({'model': self.model, 'scaler': self.scaler}, f)

        config = {
            'class_names': self.class_names,
            'class_colors': self.class_colors,
            'class_to_idx': self._class_to_idx,
            'n_samples': dict(class_counts),
            'trained_at': datetime.now().isoformat(),
        }
        with open(config_path, 'w', encoding='utf-8') as f:
            json.dump(config, f, indent=2)

        return {
            'class_names': self.class_names,
            'n_samples': dict(class_counts),
            'model_path': str(model_path),
            'config_path': str(config_path),
        }

    def load_model(self, model_path):
        """Carrega um modelo treinado previamente."""
        model_path = Path(model_path)
        if not model_path.exists():
            raise FileNotFoundError(f"Modelo nao encontrado: {model_path}")

        with open(model_path, 'rb') as f:
            data = pickle.load(f)

        self.model = data['model']
        self.scaler = data['scaler']
        self.trained = True

    def load_config(self, config_path):
        """Carrega configuracao do classificador."""
        config_path = Path(config_path)
        if not config_path.exists():
            return

        with open(config_path, 'r', encoding='utf-8') as f:
            config = json.load(f)

        self.class_names = config.get('class_names', self.class_names)
        self.class_colors = config.get('class_colors', self.class_colors)
        self._class_to_idx = config.get('class_to_idx', self._class_to_idx)
        self._idx_to_class = {int(k): v for k, v in self._class_to_idx.items()}

    def predict_single_frame(self, image):
        """Classifica um unico frame.

        Returns:
            dict com class_name, confidence, color, shortcut, internal_name, class_id
        """
        if self.model is None or self.scaler is None:
            raise RuntimeError("Modelo nao treinado ou nao carregado")

        feat = self._extract_features(image)
        if feat is None:
            return {
                "class_name": "Desconhecido",
                "confidence": 0.0,
                "color": "#999999",
                "shortcut": "",
                "internal_name": "unknown",
                "class_id": -1
            }

        feat_scaled = self.scaler.transform(feat.reshape(1, -1))
        proba = self.model.predict_proba(feat_scaled)[0]
        pred_idx = int(np.argmax(proba))
        confidence = float(proba[pred_idx])

        class_name = self._idx_to_class.get(pred_idx, "Desconhecido")
        color = self.class_colors.get(class_name, "#1565C0")

        # Determinar shortcut
        shortcut = ""
        for k, v in self.FIXED_CLASSES.items():
            if v == class_name:
                shortcut = k
                break

        # Traducao
        display_name = class_name
        if self.language == "en":
            translations = {
                "Sedimento": "Sediment",
                "Coral_Fragmento": "Coral Fragment",
                "Recife_Coral": "Coral Reef",
            }
            display_name = translations.get(class_name, class_name)

        return {
            "class_name": display_name,
            "confidence": confidence,
            "color": color,
            "shortcut": shortcut,
            "internal_name": class_name,
            "class_id": pred_idx
        }

    def list_all_classes(self):
        """Lista todas as classes disponiveis."""
        result = []
        for name in self.class_names:
            shortcut = ""
            for k, v in self.FIXED_CLASSES.items():
                if v == name:
                    shortcut = k
                    break
            result.append({
                "name": name,
                "shortcut": shortcut,
                "type": "fixed" if shortcut else "custom",
                "color": self.class_colors.get(name, "#1565C0")
            })
        return result