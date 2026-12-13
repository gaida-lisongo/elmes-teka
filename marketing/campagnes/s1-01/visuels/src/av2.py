# Vidéos 9:16 avec voix off + musique. Les changements de scène suivent les phrases de la voix.
import json,subprocess
bgs=json.load(open("bgs.json"))
# fin de scène (s, temps vidéo) : 3 coupes, la 4e scène (appel à l'action) démarre sur « Venez voir »
CUTS={"paix":[3.2,7.3,11.4],"liberte":[2.0,8.1,12.6],"perte":[2.1,6.2,10.1]}
VO_DELAY=0.3
def dur(f): return float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f]))
for a,bl in bgs.items():
  c=CUTS[a]; T=round(VO_DELAY+dur(f"audio/vo-{a}.mp3")+0.9,2)
  starts=[0]+[x-0.25 for x in c]; ends=[x+0.25 for x in c]+[T]
  inp=[]; fc=""
  for i,bg in enumerate(bl):
    d=round(ends[i]-starts[i],2); fr=int(d*30)+1
    inp+=["-loop","1","-t",str(d),"-i",bg,"-loop","1","-t",str(d),"-i",f"frames/vid-{a}-{i+1}.png"]
    fc+=(f"[{2*i}:v]scale=1188:2112:force_original_aspect_ratio=increase,crop=1188:2112,"
         f"zoompan=z='min(1+0.0025*on,1.1)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={fr}:s=1080x1920:fps=30,setsar=1[b{i}];"
         f"[b{i}][{2*i+1}:v]overlay=0:0,format=yuv420p,trim=duration={d},setpts=PTS-STARTPTS[s{i}];")
  prev="s0"
  for i in range(1,4):
    fc+=f"[{prev}][s{i}]xfade=transition=fade:duration=0.5:offset={c[i-1]-0.25:.2f}[x{i}];"; prev=f"x{i}"
  ms=int(VO_DELAY*1000)
  fc+=(f"[8:a]adelay={ms}|{ms},volume=1.6[vo];"
       f"[9:a]atrim=0:{T},volume=0.13,afade=t=in:d=0.6,afade=t=out:st={T-1.5}:d=1.5[mu];"
       f"[vo][mu]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.95,atrim=0:{T}[a]")
  subprocess.run(["ffmpeg","-y",*inp,"-i",f"audio/vo-{a}.mp3","-i","audio/musique.mp3","-filter_complex",fc,
    "-map",f"[{prev}]","-map","[a]","-c:v","libx264","-preset","medium","-crf","20","-r","30",
    "-c:a","aac","-b:a","160k","-ar","44100","-t",str(T),"-movflags","+faststart",f"../s1-01-{a}-video-9x16.mp4"],check=True,capture_output=True)
  print(a,T,"ok")
