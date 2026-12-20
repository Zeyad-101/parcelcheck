FROM python:3.12-slim
RUN pip install --no-cache-dir --only-binary=:all: numpy==2.2.6 onnxruntime==1.22.1 tokenizers==0.21.4
USER 65534
CMD ["python","-u","/app/infer.py"]