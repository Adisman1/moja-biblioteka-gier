"""Konwersja allegro/BiDi-eng-pol do CTranslate2 (int8). Model ma <pad> w środku słownika (id 1),
więc standardowe usuwanie ostatniego wiersza wag psuje rozmiar słownika — wyłączam je."""
import ctranslate2.converters.transformers as T

T.MarianMTLoader._remove_pad_weights = lambda self, spec: None
_gv = T.MarianMTLoader.get_vocabulary
T.MarianMTLoader.get_vocabulary = lambda self, model, tok: T.ModelLoader.get_vocabulary(self, model, tok)
c = T.TransformersConverter('allegro/BiDi-eng-pol', copy_files=['source.spm', 'target.spm'])
print(c.convert('ct2-eng-pol', quantization='int8', force=True))
