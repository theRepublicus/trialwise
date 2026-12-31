// Public reading aids keyed to the original records in study-index.json.
// Two summary bullets, two selected criteria and a question, followed by the patient title and original detail.
;(() => {
 const briefs = {
  "ACTRN12619001735145": [
    "Adds a second type of brain scan (PET) to an MRI scan.",
    "Tests if this helps plan radiation treatment and tell tumour growth from changes caused by treatment.",
    "Adults whose surgery confirmed a new diagnosis of glioblastoma, a type of brain cancer.",
    "The team checks plans for chemotherapy and radiation treatment.",
    "When would I need the extra scans?",
    "Extra scans to plan treatment for a brain tumour",
    "Adds a specialised PET scan to an MRI. Tests whether this helps plan radiotherapy and tell tumour growth from treatment effects."
  ],
  "ACTRN12623000096651": [
    "Uses tests on a brain tumour called a glioma to help choose treatment.",
    "Checks whether the tumour is stable after six months.",
    "Adults whose glioma has a gene change called an IDH mutation.",
    "The team checks that the tumour was grade 2 or 3 at diagnosis and has come back.",
    "Can you check my first tumour report and latest scan?",
    "Choosing treatment when a glioma comes back",
    "Uses tumour tests to guide treatment for glioma that has come back. Checks whether the tumour stays stable for six months."
  ],
  "NCT05866458": [
    "Studies whether some women can safely go without radiation treatment.",
    "Follows women who had chemotherapy before breast surgery.",
    "Women aged 18 or older whose cancer was only in the breast at diagnosis.",
    "At least eight weeks of chemotherapy before surgery. Surgery must show no invasive cancer left in the breast.",
    "What does my surgery report need to show?",
    "Is radiation needed after breast surgery?",
    "Studies whether some women can safely avoid breast radiotherapy. Follows women after chemotherapy and surgery."
  ],
  "NCT07413939": [
    "Compares two medicines for breast cancer that tests positive for HER2.",
    "Everyone also takes the same two other cancer medicines.",
    "HER2-positive breast cancer that has spread or cannot be removed by surgery.",
    "The study lab checks the HER2 result. The team reviews earlier HER2 treatment for advanced cancer.",
    "Which test results and treatment dates should I bring?",
    "Comparing medicines for advanced breast cancer",
    "Compares RO7771950 with tucatinib for advanced breast cancer. All groups also receive trastuzumab and capecitabine."
  ],
  "NCT07135882": [
    "Tests giving radiation to the original lung tumour first.",
    "Compares this with starting medicines alone.",
    "Newly diagnosed stage 4 non-small cell lung cancer that surgery or radiation cannot cure.",
    "The tumour must be suitable for radiation. Gene changes and plans for targeted treatment can affect who can join.",
    "How do my gene tests and treatment plans affect the study rules?",
    "Radiation before medicines for lung cancer",
    "Tests radiotherapy to the original lung tumour before drug treatment. Compares this with starting drug treatment alone."
  ],
  "NCT07222566": [
    "Compares two ways to start treatment.",
    "Both groups get chemotherapy, each with a different extra medicine.",
    "Adults with stage IIIB, IIIC or IV non-small cell lung cancer. The team checks surgery and radiation options.",
    "The team needs a test result called PD-L1. Some gene changes, including EGFR and ALK changes, can rule out joining.",
    "Which gene and PD-L1 test reports should I bring?",
    "Choosing a first treatment for advanced lung cancer",
    "Compares two first treatments for advanced lung cancer. Both use chemotherapy, with either PF-08634404 or pembrolizumab."
  ],
  "NCT06163820": [
    "Combines focused radiation with three medicines, including two that help the immune system fight cancer.",
    "Checks side effects and how the melanoma in the brain responds.",
    "Adults whose melanoma has spread to the brain.",
    "The team checks symptoms, the need for steroids and previous treatment.",
    "Which brain scans and medicine details should I bring?",
    "Treating melanoma that has spread to the brain",
    "Tests two immunotherapy medicines with bevacizumab and focused radiotherapy. Checks safety and how melanoma in the brain responds."
  ],
  "NCT07070232": [
    "Tests a medicine on its own or with another medicine.",
    "Checks safety and looks for early signs that it helps.",
    "The melanoma group is for advanced cancer that the team can measure.",
    "Group 1A checks earlier PD-1 or PD-L1 treatment. A BRAF gene change can affect which past treatments are needed.",
    "Which melanoma group is open and what treatment must I have had?",
    "Testing a medicine for advanced melanoma",
    "Tests BNT326 alone or with another medicine. Looks at safety and early signs of benefit in different cancer groups."
  ],
  "ANZUP 2102": [
    "Tests whether information from genes can help guide this decision.",
    "Looks at when to keep watching the cancer and when to start treatment.",
    "Cancer that has stayed inside the prostate.",
    "The team checks for a risk level called “favourable intermediate” and whether regular checks without immediate treatment are an option.",
    "What is my risk level and how often would I need checks?",
    "When to start treatment for prostate cancer",
    "Tests whether genetic information helps guide prostate cancer decisions. Looks at when to keep monitoring and when to start treatment."
  ],
  "ANZUP 2205": [
    "Everyone takes the same prostate cancer medicine.",
    "Compares adding a second medicine with adding a lookalike that has no active drug.",
    "Prostate cancer that has spread and is growing despite low testosterone levels.",
    "The study checks for a particular pattern of fats in the blood.",
    "Where can I have the study blood test?",
    "Adding a medicine for prostate cancer that is still growing",
    "Tests adding opaganib to darolutamide for prostate cancer. The comparison group takes darolutamide with a placebo."
  ],
  "NCT07659795": [
    "Tests a tablet that targets a change in the cancer called KRAS G12D.",
    "Some groups also get antibody treatment or chemotherapy.",
    "Bowel cancer that has spread and can be measured.",
    "A test must show KRAS G12D. Earlier treatment affects which group the team considers.",
    "Does my report show this exact change and is a tumour sample available?",
    "A tablet for bowel cancer with a specific gene change",
    "Tests a tablet called VS-7375 that targets KRAS G12D. Some groups also receive antibody treatment or chemotherapy."
  ],
  "NCT07221357": [
    "Compares two medicines for advanced bowel cancer.",
    "Both groups get chemotherapy with one of the two medicines.",
    "Bowel cancer that has come back or spread and cannot be cured by surgery. Earlier treatment matters.",
    "The study requires no known BRAF V600E gene change, dMMR or MSI-high result.",
    "Can we check my tumour test results against these rules?",
    "Adding different medicines to chemotherapy for bowel cancer",
    "Compares pumitamig with bevacizumab for advanced bowel cancer. Both groups receive chemotherapy."
  ],
  "NCT06330064": [
    "Tests the same medicine in several types of cancer.",
    "Tracks side effects and how tumours respond in each group.",
    "The cervical cancer group includes cancer that has spread or cannot be removed by surgery.",
    "The team checks earlier medicines and whether a tumour sample is available.",
    "Is the cervical cancer group open at this hospital?",
    "A medicine for cervical cancer that has spread or cannot be removed",
    "Tests a medicine called ifinatamab deruxtecan in several cancers. Tracks tumour response and side effects in separate groups."
  ],
  "NCT03635567": [
    "Compared adding a medicine to chemotherapy with adding a lookalike without an active drug.",
    "Studied cancer that did not go away, came back or spread.",
    "Certain types of cervical cancer that treatment to the affected area could not cure.",
    "The team checked past chemotherapy and why it was given.",
    "Are there newer studies for this type of cervical cancer?",
    "Adding a medicine to chemotherapy for cervical cancer",
    "Compared chemotherapy with and without pembrolizumab. Studied cervical cancer that persisted, returned or spread."
  ],
  "NCT07489495": [
    "Compares adding a second medicine with adding a lookalike that has no active drug.",
    "Checks how long the cancer stays under control.",
    "Advanced kidney cancer that includes clear cell cancer and cannot be removed by surgery.",
    "The team checks how many treatments you have had and which ones, including PD-1 or PD-L1 medicines.",
    "Which earlier treatments count towards the study limit?",
    "Combining medicines for advanced kidney cancer",
    "Tests a combination of zanzalintinib and belzutifan. Compares it with belzutifan plus a placebo to see how long the cancer stays controlled."
  ],
  "ANZUP 1606": [
    "Studied medicines that help the immune system fight cancer.",
    "Compared regular checks alone with taking one or two medicines.",
    "People whose kidney cancer had been removed by surgery.",
    "The study focused on people with a medium or high risk of the cancer coming back.",
    "Are other studies open after kidney cancer surgery?",
    "Treatment after kidney cancer surgery",
    "Studied immunotherapy after kidney cancer surgery. Compared monitoring alone with durvalumab alone or with tremelimumab."
  ],
  "ACTRN12623000900617": [
    "Studies changes to treatment for acute myeloid leukaemia (AML).",
    "Tests whether these changes help remission last longer after signs of leukaemia have reduced or gone away.",
    "The team checks the exact type of leukaemia and the rules for joining.",
    "The study focuses on people starting two medicines called azacitidine and venetoclax.",
    "When do I need to see the study team before starting treatment?",
    "Adjusting the first treatment for leukaemia",
    "Studies how treatment can be adjusted for acute myeloid leukaemia (AML). Looks at whether changes during treatment can help remission last longer."
  ],
  "ACTRN12625000824460": [
    "Tests a medicine after treatment for acute myeloid leukaemia.",
    "Uses tests that can find tiny amounts of leukaemia still present.",
    "This group is for people with an FLT3 gene change and signs of leukaemia still present.",
    "The wider study also has rules for joining, including kidney and liver checks.",
    "Which tests for FLT3 and remaining leukaemia do you need?",
    "When tests still show leukaemia after treatment",
    "Tests a medicine called PHI-101 after treatment for acute myeloid leukaemia. Uses sensitive tests to track small amounts of remaining disease."
  ],
  "ACTRN12621001444875": [
    "Tests radiation aimed at the liver tumour.",
    "Compares it with treatments that destroy the tumour or reach it through a blood vessel called an artery.",
    "A single new liver tumour called hepatocellular carcinoma (HCC).",
    "The team checks tumour size, cancer stage and any past liver cancer.",
    "Which scan shows the size and stage?",
    "Focused radiation for early liver cancer",
    "Tests focused radiotherapy for early liver cancer. Compares it with treatments that destroy the tumour or reach it through an artery."
  ],
  "ACTRN12623000762651": [
    "Tracked changes in blood samples around the time of treatment.",
    "Looked for signs that might help predict whether cancer would come back.",
    "Adults having treatment for a type of liver cancer called hepatocellular carcinoma (HCC).",
    "The samples needed depended on the treatment and when it was given.",
    "Are other blood test studies open after liver cancer treatment?",
    "Blood tests to study whether liver cancer comes back",
    "Follows changes in blood samples around liver cancer treatment. Looks for signs that might help predict whether cancer will return."
  ],
  "NCT07082803": [
    "Tests a medicine on its own or with other medicines.",
    "Checks safety and whether the lymphoma shrinks.",
    "Certain types of non-Hodgkin lymphoma that came back or resisted treatment.",
    "The team checks whether the lymphoma can be measured and which treatments you have tried.",
    "Does the study include my type of lymphoma?",
    "A medicine for lymphoma that came back or resisted treatment",
    "Tests TLN-121 alone or with other medicines for lymphoma. Checks safety and whether the lymphoma shrinks."
  ],
  "NCT05421663": [
    "Studied a treatment called CAR T-cell therapy for B-cell lymphoma.",
    "Researchers changed immune cells to recognise two targets on lymphoma cells.",
    "Adults with certain types of B-cell lymphoma.",
    "Tests had to show CD19, CD20 or both on the tumour. Rules also depended on the study group.",
    "Are other studies open for my lymphoma type and test results?",
    "Helping immune cells recognise lymphoma",
    "Studies CAR T-cell therapy for B-cell lymphoma. Researchers change immune cells to recognise two targets on lymphoma cells."
  ],
  "NCT06297226": [
    "Tests a treatment made from your immune cells, called CAR T-cell therapy.",
    "Checks side effects and how often the myeloma responds.",
    "Multiple myeloma that came back or stopped responding to treatment.",
    "Several past treatments are needed. The team checks which medicines you had, including any targeting BCMA.",
    "Can we check my list of past treatments together?",
    "Using your own immune cells to treat myeloma",
    "Tests a CAR T-cell treatment made from a person’s immune cells. Checks side effects and how often myeloma responds."
  ],
  "ACTRN12620000291987": [
    "Compared taking one medicine with taking two.",
    "Studied treatment after a stem cell transplant.",
    "People with newly diagnosed multiple myeloma.",
    "They needed to be able to have a transplant using their own stem cells.",
    "Are any studies open for ongoing treatment after a transplant?",
    "Ongoing treatment after a transplant for myeloma",
    "Compared lenalidomide alone with lenalidomide plus selinexor. Studied ongoing treatment after a stem cell transplant."
  ],
  "NCT07213804": [
    "Tests a medicine after a type of chemotherapy called platinum chemotherapy.",
    "The treatment it is compared with depends on when the cancer came back.",
    "Cancer of the ovary, fallopian tube or lining of the abdomen. The report must show one of the high-grade serous or endometrioid types the study covers.",
    "Groups have different rules about when cancer came back and BRCA test results. Some BRCA results can rule out joining Part C.",
    "How do my treatment dates and BRCA report affect which group to ask about?",
    "Treatment after chemotherapy for ovarian cancer",
    "Tests sofetabart mipitecan after platinum chemotherapy. The comparison treatment depends on when the cancer returned."
  ],
  "NCT06682988": [
    "Compares two ways of giving the same medicine.",
    "Tests smaller doses every two weeks against a dose every three weeks.",
    "High-grade serous cancer of the ovary, fallopian tube or lining of the abdomen that resists platinum chemotherapy.",
    "Tumour tests must show high levels of a protein called folate receptor alpha (FRα).",
    "Can you use my existing tumour sample for the FRα test?",
    "How often to give an ovarian cancer medicine",
    "Compares two schedules for mirvetuximab. Tests smaller doses every two weeks against a dose every three weeks."
  ],
  "NCT06673017": [
    "Tests an extra medicine alongside chemotherapy.",
    "Looks for a dose that can be given safely.",
    "A type of pancreatic cancer called pancreatic ductal adenocarcinoma (PDAC) that has not been treated.",
    "Scans help the team check if the tumour is hard to remove or has grown into nearby areas.",
    "Which scans should the surgery team review?",
    "Finding a dose to use with chemotherapy for pancreatic cancer",
    "Tests PTM-101 alongside chemotherapy for pancreatic cancer. Looks for a dose that can be given safely."
  ],
  "NCT07555587": [
    "Plans to test an extra medicine with chemotherapy.",
    "Will check safety and look for early signs that it helps.",
    "A tissue or cell test must show pancreatic ductal adenocarcinoma, a type of pancreatic cancer.",
    "The cancer must be locally advanced and the team must consider surgery unsuitable.",
    "When will the hospital know if it can start checking who can join?",
    "Testing a combination when pancreatic cancer surgery is not an option",
    "Plans to test NRT6008 alongside chemotherapy. Will check safety and early signs of benefit."
  ],
  "ACTRN12621000901808": [
    "Tests a medicine that helps the immune system fight cancer before surgery.",
    "Looks at whether people might need less surgery or radiation treatment.",
    "A locally advanced skin cancer called cutaneous squamous cell carcinoma that can be removed by surgery.",
    "The team checks if radiation treatment (radiotherapy) would usually be needed after surgery.",
    "When should the team review my surgery plans?",
    "A medicine before skin cancer surgery",
    "Tests pembrolizumab before surgery for skin cancer. Looks at whether less surgery or radiotherapy may be needed."
  ],
  "ACTRN12625000197437": [
    "Plans to give a medicine every three weeks for skin cancer of the head or neck.",
    "Scans will track changes during treatment.",
    "Stage 3 or 4 skin cancer of the head or neck called cutaneous squamous cell carcinoma.",
    "The team checks symptoms or scans for signs of spread along specific nerves.",
    "Which hospital will check my scans when the study starts?",
    "Skin cancer that has spread along large nerves",
    "Plans to study cemiplimab for skin cancer that has spread along large nerves. Scans will track changes during treatment."
  ],
  "NCT06731478": [
    "Compares two medicines given with chemotherapy for cancer that tests positive for HER2.",
    "Both groups may also get another medicine.",
    "HER2-positive cancer in the stomach or where the food pipe meets it. It must have spread or be a cancer that surgery cannot remove.",
    "The team checks earlier treatment for advanced cancer and arranges HER2 and PD-L1 tests.",
    "Can the study lab use my existing tissue sample?",
    "Comparing first treatments for advanced stomach cancer",
    "Compares first treatments for advanced stomach cancer. Tests trastuzumab deruxtecan combinations against a trastuzumab combination."
  ],
  "NCT06921837": [
    "Tests a medicine on its own and checks side effects.",
    "Looks for a dose to use in future studies.",
    "Cancer of the stomach or where it meets the food pipe that has spread or cannot be removed.",
    "The team checks if the cancer can be measured and asks about past standard treatment or trouble tolerating it.",
    "Which treatment records and tumour tests do you need?",
    "Finding a dose for a stomach cancer medicine",
    "Tests a medicine called BDC-4182 on its own. Checks side effects and looks for a dose for further research."
  ]
}
 function add(parent, tag, value, css='') {
   const node=document.createElement(tag)
   node.textContent=value
   node.className=css
   parent.append(node)
   return node
 }
 function bullets(parent, items, css) {
   const list=add(parent,'ul','',css)
   for(const item of items) add(list,'li',item)
 }
 function careQuestions(panel,study,row,closed,planned) {
   const question=closed?'Where can I find similar studies?':
     planned?'This study has not started taking people yet. When might it open?':
     'Is my hospital accepting people for this study group?'
   const lines=[study.id+' — '+question,row[4]]
   add(panel,'h4','Ask your care team')
   const list=add(panel,'ol','','brief-points')
   for(const line of lines) add(list,'li',line)
   const copy=add(panel,'button','Copy questions','copy-questions')
   copy.type='button'
   const status=add(panel,'small','')
   status.setAttribute('role','status')
   copy.onclick=async()=>{
     const text=lines.join('\n')
     status.textContent=''
     try {
       await navigator.clipboard.writeText(text)
       status.textContent='Questions and study number copied.'
     } catch {
       status.textContent='Select the questions below and copy them.'
       const field=add(status,'textarea','')
       field.readOnly=true
       field.rows=5
       field.setAttribute('aria-label','Questions and study number')
       field.value=text
       field.focus()
       field.select()
     }
   }
 }
 // No verified study-specific satellite arrangement is attached to our current finder records.
 // Do not derive one from a matching hospital name or a study-wide status.
 // Cancer guides also dynamically import this script, where currentScript is null.
 const scriptURL = document.currentScript?.src
 const networkURL = scriptURL ? new URL('cancer-trial-hospitals/#teletrial-network', scriptURL).href : null
 function travelQuestions(panel, closed) {
   const box=add(panel,'details','','teletrial-visit-plan')
   add(box,'summary',closed?'Exploring a similar study closer to home?':'Could I do some visits closer to home?')
   add(box,'p','Teletrial access is not verified for this listing. Ask the study team what its approved plan allows.')
   const items=[
     ['Local hospital','Could blood tests, scans or other required visits be done at an approved local hospital?'],
     ['Video','Which consultations, if any, could be done by video?'],
     ['Primary hospital','Which visits require travel to the main hospital, and how often?']
   ]
   for(const [label, question] of items) {
     const p=add(box,'p','')
     add(p,'strong',label+' · ')
     p.append(document.createTextNode(question))
   }
   add(box,'p','Can my local hospital participate as a satellite site?')
   const link=add(box,'a','Explore documented teletrial networks →')
   link.href=networkURL
 }
 /* teletrial-evidence:start */
 const teletrialEvidence = {"ACTRN12621001444875": {"url": "https://trialwise.com.au/liver-cancer-clinical-trials/#socrates-teletrial", "label": "Historical teletrial account for this study (July 2025)"}}
 /* teletrial-evidence:end */
 window.studyBrief = {
   evidenceLink(parent, study) {
     const link = Object.hasOwn(teletrialEvidence, study.id) ? teletrialEvidence[study.id] : null
     if (!link || !scriptURL) return
     const note = add(parent, 'p', '', 'teletrial-evidence')
     add(note, 'a', link.label).href = new URL(link.url.replace('https://trialwise.com.au/', ''), scriptURL).href
     note.append(document.createTextNode(' · Current local arrangements unconfirmed.'))
   },
   accessBadge(parent) { add(parent,'span','Teletrial access not verified','teletrial-badge') },
   title(study) { return briefs[study.id]?.[5] || study.name },
   overview(study) { return briefs[study.id]?.slice(0,2).join(' ') || study.summary },
   summary(parent, study) {
     const row=briefs[study.id]
     if(row) bullets(parent,row.slice(0,2),'plain-summary brief-points')
     else add(parent,'p',study.summary,'plain-summary')
   },
   steps(parent, study, fold=true, includeTravel=false) {
     const row=briefs[study.id]
     if(!row) return
     const panel=add(parent,fold?'details':'div','','brief-panel')
     if(fold) {
       const toggle=add(panel,'summary','Who might join and what to do next')
       toggle.setAttribute('aria-label','Who might join and what to do next for '+row[5])
     }
     const closed=['Completed','Stopped early','Active, not recruiting','In follow-up, not recruiting'].includes(study.studyStatus)
     const planned=study.studyStatus==='Not yet recruiting'
     if(!fold) careQuestions(panel,study,row,closed,planned)
     add(panel,'h4',closed?'Who the study was for':'Who might join?')
     bullets(panel,row.slice(2,4),'brief-points')
     add(panel,'small',closed?'This study has stopped taking new people. Only some rules are shown.':'Other rules apply. Only the study team can confirm if you can join.')
     if(fold) {
       add(panel,'h4','Next steps')
       const first=closed?'Ask your care team about similar studies that are open.':
         planned?'Ask your team when the study might open. It has not started taking people yet.':
         'Ask your care team if your hospital is accepting people for this study group.'
       const list=add(panel,'ol','','brief-points')
       add(list,'li',first)
       add(list,'li','Give your team the study number '+study.id+' and ask “'+row[4]+'”')
     }
     if(includeTravel && networkURL) travelQuestions(panel,closed)
     const reference=add(panel,'details','','study-reference')
     add(reference,'summary',fold?'Study name and details for your doctor':'Details for your doctor')
     add(reference,'strong',study.name)
     add(reference,'p',row[6])
   }
 }
})()
