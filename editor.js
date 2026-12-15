function answerValue(raw, options){
 const value=raw.trim();
 if(!options.length)return value;
 const exact=options.findIndex(v=>v.toLowerCase()===value.toLowerCase());
 if(exact>=0)return exact;
 if(!value)return -1;
 const letter=value.match(/^(?:option\s+)?\(?([a-h])\)?(?:[.):\s-].*)?$/i);
 return letter?letter[1].toUpperCase().charCodeAt(0)-65:-1;
}
function parseQuestions(source){
 const [body,keyText='']=source.replace(/\r/g,'').split(/^\s*answer\s+key\b[ \t]*:?[ \t]*/im);
 const keys=new Map();
 for(const m of keyText.matchAll(/(?:^|[,;\n]|\s)(\d+)\s*[.):=-]\s*(.*?)(?=\s+\d+\s*[.):=-]|[,;\n]|$)/gm))keys.set(Number(m[1]),m[2].trim());
 const items=[];let current=null,part='prompt';
 const start=(prompt,number)=>{current={prompt,number,options:[],answer:''};items.push(current);part='prompt'};
 // A name such as "B) D. Gukesh" starts with an initial, not another option.
 const lines=body.replace(/[ \t]+(?=(?:[A-H][.)]|\([A-H]\))\s+)/gi,(space,offset,text)=>{
  const previous=text.slice(Math.max(0,offset-4),offset);
  return /(?:^|\s)(?:[A-H][.)]|\([A-H]\))$/i.test(previous)?space:'\n';
 }).replace(/\s+(?=(?:correct\s+answer|answer|ans)\s*[:=])/gi,'\n').split('\n');
 for(let line of lines){
 line=line.trim();if(!line)continue;
 const numbered=line.match(/^(?:(?:question|q)\s*\.?\s*)?(\d+)\s*[.):\-]\s*(.*)$/i);
 const answer=line.match(/^(?:correct\s+answer|answer|ans)\.?\s*[:=\-]\s*(.*)$/i);
 const option=line.match(/^(?:\(([A-H])\)|([A-H])[.)])\s*(.*)$/i);
 if(numbered){start(numbered[2],Number(numbered[1]));continue}
 if(answer&&current){current.answer=answer[1];part='answer';continue}
 if(option&&current){
  const marked=/^(?:✓|✔|✅)\s*|\s*(?:✓|✔|✅|\(correct\))$/ig;
  const choice=option[3].replace(marked,'').trim();
  if(choice!==option[3].trim())current.answer=option[1]||option[2];
  current.options.push(choice);part='option';continue
 }
 if(!current||part==='answer'||(part==='prompt'&&current.prompt.endsWith('?')&&line.endsWith('?'))||/^Q(?:uestion)?\s*:/i.test(line)){start(line.replace(/^Q(?:uestion)?\s*:\s*/i,''),items.length+1);continue}
 if(part==='option')current.options[current.options.length-1]+=' '+line;
 else current.prompt+=' '+line;
 }
 if(!items.length)throw Error('Include at least one question.');
 return items.map((r,i)=>{
 const raw=r.answer||keys.get(r.number)||'';
 const key=answerValue(raw,r.options);
 return ['Quiz',r.prompt,r.options,r.options.length ? (key>=0 && key<r.options.length ? key : '') : raw];
 });
}
async function pdfText(file){
 if(file.size>15*1024*1024)throw Error('Choose a PDF smaller than 15 MB.');
 const pdfjs=await import('/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker.mjs';
 const pdf=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true}).promise;
 try{
 if(pdf.numPages>150)throw Error('Choose a PDF with at most 150 pages.');
 const pages=[];
 for(let i=1;i<=pdf.numPages;i++){
 const page=await pdf.getPage(i),content=await page.getTextContent();
 let text='',lastY=null;
 for(const item of content.items){if(!('str' in item))continue;const y=item.transform[5];if(lastY!==null&&Math.abs(y-lastY)>3&&!text.endsWith('\n'))text+='\n';text+=item.str+(item.hasEOL?'\n':' ');lastY=y}
 pages.push(text);page.cleanup();
 }
 const text=pages.join('\n').trim();if(!text)throw Error('This PDF has no selectable text. Paste its OCR text to import it.');return text;
 }finally{await pdf.destroy()}
}
let draft,position=0;
function showQuestion(){
 const q=draft.questions[position];
 $('position').textContent='Question '+(position+1)+' of '+draft.questions.length;
 $('durationField').value=q[4]??20; $('promptField').value=q[1];$('optionField').value=q[2].join('\n');
 $('answerField').value=q[2].length?(Number.isInteger(q[3])?String.fromCharCode(65+q[3]):q[3]):q[3];
 $('prevQ').disabled=!position;$('nextQ').disabled=position===draft.questions.length-1;$('removeQ').disabled=draft.questions.length===1;
}
function readQuestion(){
 const options=$('optionField').value.split('\n').map(s=>s.trim()).filter(Boolean);
 const answer=$('answerField').value.trim(),key=answerValue(answer,options);
 draft.questions[position]=[draft.questions[position][0],$('promptField').value.trim(),options,options.length&&(key<0||key>=options.length)?answer:key,Number($('durationField').value)];
}
function selectEditorSection(name){
 for(const button of document.querySelectorAll('.editorTabs button')){
 const selected=button.dataset.section===name;
 $(button.dataset.section+'Section').hidden=!selected;
 button.setAttribute('aria-pressed',String(selected));
 }
}
document.querySelector('.editorTabs').onclick=e=>{if(e.target.dataset.section)selectEditorSection(e.target.dataset.section)};
async function openEditor(options={}){
 try{draft=options.create?{lobby:crypto.randomUUID(),title:'',editable:true,questions:[['Quiz','',[],'']]}:await api('edit',{});
 $('editorTitle').textContent=draft.lobby?'Create a quiz':'Edit quiz';$('saveQuiz').textContent=draft.lobby?'Create lobby':'Save quiz';if(!draft.editable)throw Error('Open a new lobby to edit the quiz.');
 position=0;$('quizTitle').value=draft.title;$('sourceText').value='';$('sourceFile').value='';$('editStatus').textContent='';showQuestion();selectEditorSection('settings');$('quizEditor').showModal()}catch(e){notice(e.message)}
}
$('prevQ').onclick=()=>{readQuestion();position--;showQuestion()};
$('nextQ').onclick=()=>{readQuestion();position++;showQuestion()};
$('addQ').onclick=()=>{readQuestion();draft.questions.push(['Quiz','',[],'']);position=draft.questions.length-1;showQuestion()};
$('removeQ').onclick=()=>{draft.questions.splice(position,1);position=Math.min(position,draft.questions.length-1);showQuestion()};
let importVersion=0, analysisTimer, readingFile=false, pendingImport=[];
function resetImport(){
 $('aiStatus').textContent='';
 importVersion++;readingFile=false;clearTimeout(analysisTimer);pendingImport=[];
 $('importReview').hidden=true;$('reviewRows').replaceChildren();
}
function reviewField(parent,label,value,multiline=false){
 const wrapper=document.createElement('label');
 wrapper.textContent=label;
 const field=document.createElement(multiline?'textarea':'input');
 if(multiline)field.rows=2;
 field.value=value;wrapper.append(field);parent.append(wrapper);
 return field;
}
function analyzeSource(){
 const source=$('sourceText').value.trim();
 if(!source)return;
 try{
  showReview(parseQuestions(source));
 }catch(err){$('editStatus').textContent=err.message}
}
function showReview(questions){
  const fragment=document.createDocumentFragment();
  pendingImport=questions.map(([,prompt,options,key],i)=>{
   const item=document.createElement('details');
   const heading=document.createElement('summary');
   item.append(heading);fragment.append(item);
   const question=reviewField(item,'Question',prompt,true);
   const choices=reviewField(item,'Choices, one per line',options.join('\n'),true);
   const answer=reviewField(item,'Correct answer',options.length&&Number.isInteger(key)?String.fromCharCode(65+key):key);
   const read=()=>{
    const opts=choices.value.split('\n').map(s=>s.trim()).filter(Boolean);
    return ['Quiz',question.value.trim(),opts,answerValue(answer.value,opts)];
   };
   const valid=()=>{
    const [,q,o,k]=read();
    return q.length>0&&q.length<=3000&&o.length!==1&&o.length<=8&&o.every(v=>v.length<=1000)&&(o.length?k>=0&&k<o.length:k.length>0&&k.length<=1000);
   };
   const refresh=()=>heading.textContent=(i+1)+'. '+(question.value.trim().slice(0,85)||'Untitled question')+(valid()?'':' · Needs review');
   item.addEventListener('input',refresh);refresh();item.open=i===0;
   return {item,read,valid};
  });
  $('reviewRows').replaceChildren(fragment);$('importReview').hidden=false;
  $('reviewCount').textContent=questions.length+' question'+(questions.length===1?'':'s')+' detected. Expand each question to check or edit its answer.';
  $('editStatus').textContent='';
}
$('sourceText').oninput=()=>{
 resetImport();$('editStatus').textContent=$('sourceText').value.trim()?'Analyzing questions…':'';
 analysisTimer=setTimeout(analyzeSource,400);
};
$('sourceFile').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 resetImport();const version=importVersion;readingFile=true;$('sourceText').value='';$('editStatus').textContent='Reading file…';
 try{
  const source=/\.pdf$/i.test(file.name)||file.type==='application/pdf'?await pdfText(file):await file.text();
  if(version!==importVersion)return;
  $('sourceText').value=source;
  if(source.trim())analyzeSource();else $('editStatus').textContent='This file is empty.';
 }catch(err){if(version===importVersion)$('editStatus').textContent=err.message}finally{if(version===importVersion)readingFile=false}
};
$('quizEditor').addEventListener('close',resetImport);
$('acceptImport').onclick=()=>{
 if(!pendingImport.length)return;
 const invalid=pendingImport.find(entry=>!entry.valid());
 if(invalid){invalid.item.open=true;invalid.item.scrollIntoView({block:'nearest'});$('editStatus').textContent='Check the flagged question, its choices and its correct answer.';return}
 readQuestion();
 const additions=pendingImport.map(entry=>entry.read());
 const current=draft.questions[position];
 if(!current[1]&&!current[2].length&&!current[3])draft.questions.splice(position,1);
 position=draft.questions.length;draft.questions=draft.questions.concat(additions);
 resetImport();$('sourceText').value='';$('sourceFile').value='';
 showQuestion();selectEditorSection('questions');$('editStatus').textContent='Added '+additions.length+' reviewed question'+(additions.length===1?'':'s')+' to your draft.';
};
$('saveQuiz').onclick=async()=>{
 if(pendingImport.length||$('sourceText').value.trim()||readingFile){selectEditorSection('import');$('editStatus').textContent='Finish reviewing the import, or clear the source text to discard it.';return}
 readQuestion();const title=$('quizTitle').value.trim();
 if(!title){selectEditorSection('settings');$('editStatus').textContent='Enter a quiz title.';return}
 const invalid=draft.questions.findIndex(([,p,o,k,t=20])=>!Number.isSafeInteger(t)||t<1||t>86400||!p||p.length>3000||o.some(v=>v.length>1000)||o.length>8||o.length===1||(o.length?(!Number.isInteger(k)||k<0||k>=o.length):!k||k.length>1000));
 if(invalid>=0){selectEditorSection('questions');position=invalid;showQuestion();$('editStatus').textContent='Check the question, choices, correct answer and timer (1–86400 seconds).';return}
 $('saveQuiz').disabled=true;
 try{if(draft.lobby){if(!creatorKey){creatorKey='creator_'+crypto.randomUUID();localStorage.setItem('rallyCreator',creatorKey)}const result=await api('publishQuiz',{lobby:draft.lobby,title,questions:draft.questions});location.assign(joinUrl(result.lobby));return}await api('save',{room:draft.room,revision:draft.revision,title,questions:draft.questions});$('quizEditor').close();notice('Quiz saved.');await sync()}catch(e){$('editStatus').textContent=e.message}finally{$('saveQuiz').disabled=false}
};

$('discardImport').onclick=()=>{
 resetImport();
 $('sourceText').value='';
 $('sourceFile').value='';
 $('editStatus').textContent='';
};
$('quizEditor').addEventListener('close',()=>{$('aiTopic').value=''});
async function requestQuestions(mode){
 const text=$(mode==='topic'?'aiTopic':'sourceText').value.trim();
 const count=Number($('aiCount').value);
 const status=$('aiStatus');
 if(readingFile||!text||!Number.isInteger(count)||count<1||count>15){
  status.textContent='Enter a topic or load your text first. Choose 1–15 questions.';
  return;
 }
 if(pendingImport.length&&!confirm('Replace the current import review with Groq results?'))return;
 clearTimeout(analysisTimer);
 const version=++importVersion;
 const controls=['aiGenerate','aiExtract','aiTopic','aiCount','sourceText','sourceFile','saveQuiz','acceptImport'];
 controls.forEach(id=>$(id).disabled=true);
 status.textContent='Preparing questions with Groq…';
 try{
  const result=await api('generate',{mode,text,count});
  if(version!==importVersion)return;
  showReview(result.questions);
  status.textContent='Review the questions and verify the answers.';
  $('importReview').scrollIntoView({block:'nearest'});
 }catch(error){
  if(version===importVersion)status.textContent=error.message;
 }finally{
  controls.forEach(id=>$(id).disabled=false);
 }
}
$('aiGenerate').onclick=()=>requestQuestions('topic');
$('aiExtract').onclick=()=>requestQuestions('extract');
