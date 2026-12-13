import json,subprocess
bgs=json.load(open("bgs.json"))
def run(c): subprocess.run(c,check=True,capture_output=True)
for a,bl in bgs.items():
  # GIF : 4 images, 1,8 s chacune, boucle infinie
  fr=[f"frames/gif-{a}-{i}.png" for i in range(1,5)]
  inp=sum([["-loop","1","-t","1.8","-i",f] for f in fr],[])
  fc="".join(f"[{i}:v]scale=720:900,setsar=1,fps=10[v{i}];" for i in range(4))+"".join(f"[v{i}]" for i in range(4))+"concat=n=4:v=1[c];[c]split[x][y];[x]palettegen=max_colors=192[p];[y][p]paletteuse=dither=sierra2_4a"
  run(["ffmpeg","-y",*inp,"-filter_complex",fc,"-loop","0",f"../s1-01-{a}.gif"])
  # Vidéo 9:16, 4 scènes de 4 s, zoom lent + texte, fondus 0,5 s => 14,5 s
  D=4; inp=[]; fc=""
  for i,bg in enumerate(bl):
    inp+=["-loop","1","-t",str(D),"-i",bg,"-loop","1","-t",str(D),"-i",f"frames/vid-{a}-{i+1}.png"]
    fc+=(f"[{2*i}:v]scale=1188:2112:force_original_aspect_ratio=increase,crop=1188:2112,"
         f"zoompan=z='min(1+0.0025*on,1.1)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={D*30}:s=1080x1920:fps=30,setsar=1[b{i}];"
         f"[b{i}][{2*i+1}:v]overlay=0:0,format=yuv420p,trim=duration={D},setpts=PTS-STARTPTS[s{i}];")
  off=D-0.5; prev="s0"
  for i in range(1,4):
    fc+=f"[{prev}][s{i}]xfade=transition=fade:duration=0.5:offset={off:.1f}[x{i}];"; prev=f"x{i}"; off+=D-0.5
  fc=fc.rstrip(";")
  run(["ffmpeg","-y",*inp,"-f","lavfi","-t","14.5","-i","anullsrc=r=44100:cl=stereo","-filter_complex",fc,"-map",f"[{prev}]","-map","8:a","-c:v","libx264","-preset","medium","-crf","20","-r","30","-c:a","aac","-shortest","-movflags","+faststart",f"../s1-01-{a}-video-9x16.mp4"])
  print(a,"ok")
