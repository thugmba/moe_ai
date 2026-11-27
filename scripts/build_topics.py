"""Rebuild title embeddings, semantic clusters, and 3D PCA coordinates."""
import json
import os
from pathlib import Path
import numpy as np
import jieba
from sentence_transformers import SentenceTransformer
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.feature_extraction.text import TfidfVectorizer

root=Path(__file__).resolve().parents[1]
records=json.loads((root/'data/tpr_ai_projects_113_114.json').read_text())
titles=[r['projectName'] for r in records]
model=SentenceTransformer(os.getenv('TPR_EMBEDDING_MODEL', 'sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2'), device='cuda')
emb=model.encode(titles, batch_size=32, normalize_embeddings=True, show_progress_bar=True)
cluster=KMeans(n_clusters=8, random_state=42, n_init=20).fit(emb)
pca=PCA(n_components=3, random_state=42); coords=pca.fit_transform(emb)
# Character n-grams are descriptive labels, not a linguistic segmentation.
stop={'教學','學習','研究','計畫','成效','學生','課程','應用','透過','提升','探討','生成','人工智慧','智慧','融入','結合','實踐','之','以','與','的','及','為','在','對','中','ai','之探討','生成式','人工','智慧','成式'}
def tokenize(text):
 return [x.strip().lower() for x in jieba.cut(text) if len(x.strip()) >= 2 and x.strip().lower() not in stop]
vectorizer=TfidfVectorizer(tokenizer=tokenize, token_pattern=None, min_df=2, max_df=.6, lowercase=True)
mat=vectorizer.fit_transform(titles); terms=vectorizer.get_feature_names_out(); topics=[]
for k in range(8):
 idx=np.where(cluster.labels_==k)[0]; mean=np.asarray(mat[idx].mean(axis=0)).ravel(); other=np.asarray(mat.mean(axis=0)).ravel(); order=np.argsort(mean-other)[::-1]
 keywords=[]
 for i in order:
  t=terms[i].strip()
  if len(t)<2 or any(t in x or x in t for x in keywords): continue
  keywords.append(t)
  if len(keywords)==5: break
 reps=idx[np.argsort(np.linalg.norm(emb[idx]-cluster.cluster_centers_[k],axis=1))[:3]]
 topics.append({'id':k,'size':len(idx),'terms':keywords,'representatives':[records[i]['id'] for i in reps]})
out={'model':'sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2','method':'K-means (k=8, random_state=42) on normalized title embeddings; 3D PCA for display; jieba token TF-IDF contrastive cluster labels','explained_variance_ratio':pca.explained_variance_ratio_.tolist(),'topics':topics,'points':[{'id':r['id'],'cluster':int(cluster.labels_[i]),'xyz':[round(float(x),6) for x in coords[i]]} for i,r in enumerate(records)]}
serialized=json.dumps(out,ensure_ascii=False,separators=(',',':'))
(root/'data/title_topics.json').write_text(serialized)
(root/'data/title_topics.js').write_text('window.TPR_TOPICS='+serialized+';\n')
print('Topics:',[(x['id'],x['size'],x['terms']) for x in topics])
