// Public reading aids keyed to the original records in study-index.json.
// Two summary bullets, two selected criteria and one question. Never used to filter.
;(() => {
 const briefs = {
  "ACTRN12619001735145": [
    "Adds a specialised PET scan to an MRI.",
    "Tests whether this helps plan radiotherapy and tell tumour growth from treatment effects.",
    "Adults with newly diagnosed glioblastoma confirmed after surgery.",
    "The team checks plans for chemotherapy and radiotherapy.",
    "When would I need the extra scans?"
  ],
  "ACTRN12623000096651": [
    "Uses tumour tests to guide treatment for glioma that has come back.",
    "Checks whether the tumour stays stable for six months.",
    "Adults with an IDH mutation in the glioma.",
    "The original tumour grade and evidence of recurrence matter. The record describes grade 2 or 3 at diagnosis.",
    "Can you review my original pathology report and latest scan?"
  ],
  "NCT05866458": [
    "Studies whether some women can safely avoid breast radiotherapy.",
    "Follows women after chemotherapy and surgery.",
    "Women aged 18 or over with cancer limited to the breast at diagnosis.",
    "At least eight weeks of chemotherapy before surgery, with no invasive cancer left in the breast at surgery.",
    "Does my surgery report meet the study requirements?"
  ],
  "NCT07413939": [
    "Compares RO7771950 with tucatinib for advanced breast cancer.",
    "All groups also receive trastuzumab and capecitabine.",
    "HER2-positive breast cancer that has spread or cannot be removed by surgery.",
    "The team checks HER2 in a central lab and reviews previous HER2 treatment for advanced disease.",
    "Which HER2 reports and treatment dates should I bring?"
  ],
  "NCT07135882": [
    "Tests radiotherapy to the original lung tumour before drug treatment.",
    "Compares this with starting drug treatment alone.",
    "Newly diagnosed stage IV non-small cell lung cancer that cannot be cured with surgery or radiotherapy.",
    "The tumour must be suitable for radiotherapy. Gene changes and plans for targeted treatment can affect entry.",
    "How do my gene results and planned treatment affect the study rules?"
  ],
  "NCT07222566": [
    "Compares two first treatments for advanced lung cancer.",
    "Both use chemotherapy, with either PF-08634404 or pembrolizumab.",
    "Adults with stage IIIB, IIIC or IV non-small cell lung cancer. Surgery and radiotherapy options matter.",
    "The team needs a PD-L1 result. Some gene changes, including EGFR and ALK changes, can rule out participation.",
    "Which gene and PD-L1 test reports should I bring?"
  ],
  "NCT06163820": [
    "Tests two immunotherapy medicines with bevacizumab and focused radiotherapy.",
    "Checks safety and how melanoma in the brain responds.",
    "Adults with melanoma that has spread to the brain.",
    "The team checks symptoms, steroid needs and earlier treatment.",
    "Which brain scans and medication details should I bring?"
  ],
  "NCT07070232": [
    "Tests BNT326 alone or with another medicine.",
    "Looks at safety and early signs of benefit in different cancer groups.",
    "The melanoma group is for advanced disease that can be measured.",
    "Group 1A checks previous PD-1 or PD-L1 treatment. A BRAF mutation can affect which prior treatments are required.",
    "Which melanoma group is open and what prior treatment does it require?"
  ],
  "ANZUP 2102": [
    "Tests whether genetic information helps guide prostate cancer decisions.",
    "Looks at when to keep monitoring and when to start treatment.",
    "Prostate cancer that has not spread beyond the prostate.",
    "The team checks for favourable intermediate risk and whether active surveillance is an option.",
    "Can you confirm my risk group and explain the monitoring visits?"
  ],
  "ANZUP 2205": [
    "Tests adding opaganib to darolutamide for prostate cancer.",
    "The comparison group takes darolutamide with a placebo.",
    "Prostate cancer that has spread and is growing despite low testosterone.",
    "The study looks for a particular pattern of fats in the blood.",
    "Where is the study blood test done?"
  ],
  "NCT07659795": [
    "Tests a tablet called VS-7375 that targets KRAS G12D.",
    "Some groups also receive antibody treatment or chemotherapy.",
    "Bowel cancer that has spread and can be measured.",
    "Testing must show KRAS G12D. The study group depends on previous treatment.",
    "Can you confirm the exact KRAS change and whether tissue is available?"
  ],
  "NCT07221357": [
    "Compares pumitamig with bevacizumab for advanced bowel cancer.",
    "Both groups receive chemotherapy.",
    "Bowel cancer that has returned or spread and cannot be cured by surgery. Previous treatment matters.",
    "The record specifies no known BRAF V600E mutation, dMMR or MSI-high cancer.",
    "Can we check my BRAF, MMR and MSI results against the study rules?"
  ],
  "NCT06330064": [
    "Tests a medicine called ifinatamab deruxtecan in several cancers.",
    "Tracks tumour response and side effects in separate groups.",
    "The cervical cancer group includes cancer that cannot be removed by surgery or has spread.",
    "The team checks previous drug treatment and whether a tumour sample is available.",
    "Is the cervical cancer group open at this hospital?"
  ],
  "NCT03635567": [
    "Compared chemotherapy with and without pembrolizumab.",
    "Studied cervical cancer that persisted, returned or spread.",
    "The study included specific types of cervical cancer that could not be cured with local treatment.",
    "Previous chemotherapy and the reason it was given mattered.",
    "Are there newer studies for this type of cervical cancer?"
  ],
  "NCT07489495": [
    "Tests a combination of zanzalintinib and belzutifan.",
    "Compares it with belzutifan plus a placebo to see how long the cancer stays controlled.",
    "Advanced kidney cancer with a clear cell component that cannot be removed by surgery.",
    "The number and type of earlier treatments matter, including prior PD-1 or PD-L1 therapy.",
    "Which earlier treatments count towards the study limit?"
  ],
  "ANZUP 1606": [
    "Studied immunotherapy after kidney cancer surgery.",
    "Compared monitoring alone with durvalumab alone or with tremelimumab.",
    "Kidney cancer had been removed by surgery.",
    "The study focused on people at intermediate or high risk of the cancer returning.",
    "Are there other studies after kidney cancer surgery?"
  ],
  "ACTRN12623000900617": [
    "Studies how treatment can be adjusted for acute myeloid leukaemia (AML).",
    "Looks at whether changes during treatment can help remission last longer.",
    "The team checks the exact leukaemia diagnosis and trial registration requirements.",
    "The study focuses on people starting azacitidine and venetoclax.",
    "When would I need to be assessed in relation to my first treatment?"
  ],
  "ACTRN12625000824460": [
    "Tests a medicine called PHI-101 after treatment for acute myeloid leukaemia.",
    "Uses sensitive tests to track small amounts of remaining disease.",
    "This group focuses on leukaemia with an FLT3 gene change and signs of remaining disease.",
    "The wider INTERCEPT study rules also apply, including kidney and liver checks.",
    "Which FLT3 and residual disease test results do you need?"
  ],
  "ACTRN12621001444875": [
    "Tests focused radiotherapy for early liver cancer.",
    "Compares it with treatments that destroy the tumour or reach it through an artery.",
    "A single new liver tumour called hepatocellular carcinoma (HCC).",
    "The team checks tumour size, stage and any history of liver cancer.",
    "Which scan will you use to check the size and stage?"
  ],
  "ACTRN12623000762651": [
    "Follows changes in blood samples around liver cancer treatment.",
    "Looks for signs that might help predict whether cancer will return.",
    "Adults receiving treatment for hepatocellular carcinoma (HCC).",
    "The type and timing of treatment determined which samples were needed.",
    "Are other blood sample studies open after liver cancer treatment?"
  ],
  "NCT07082803": [
    "Tests TLN-121 alone or with other medicines for lymphoma.",
    "Checks safety and whether the lymphoma shrinks.",
    "Certain types of non-Hodgkin lymphoma that returned or resisted treatment.",
    "The team checks whether disease can be measured and which treatments were tried.",
    "Does the study include my lymphoma subtype?"
  ],
  "NCT05421663": [
    "Studies CAR T-cell therapy for B-cell lymphoma.",
    "Researchers change immune cells to recognise two targets on lymphoma cells.",
    "Adults with selected B-cell lymphomas.",
    "Tumour testing needed to show CD19, CD20 or both. The specific study group also mattered.",
    "Are other studies open for my lymphoma type and test results?"
  ],
  "NCT06297226": [
    "Tests a CAR T-cell treatment made from a person’s immune cells.",
    "Checks side effects and how often myeloma responds.",
    "Multiple myeloma that has returned or stopped responding to treatment.",
    "Several previous treatments are required. The team checks the drug types, including treatment targeting BCMA.",
    "Can we review my treatment list against the study requirements?"
  ],
  "ACTRN12620000291987": [
    "Compared lenalidomide alone with lenalidomide plus selinexor.",
    "Studied ongoing treatment after a stem cell transplant.",
    "Newly diagnosed multiple myeloma.",
    "The study was for people suitable for a transplant using their own stem cells.",
    "Are any other maintenance studies open after transplant?"
  ],
  "NCT07213804": [
    "Tests sofetabart mipitecan after platinum chemotherapy.",
    "The comparison treatment depends on when the cancer returned.",
    "Selected high-grade serous or endometrioid cancers of the ovary, fallopian tube or abdominal lining.",
    "The timing of recurrence and BRCA rules vary by group. Part C has a BRCA exclusion.",
    "Which group applies to my treatment dates and BRCA report?"
  ],
  "NCT06682988": [
    "Compares two schedules for mirvetuximab.",
    "Tests smaller doses every two weeks against a dose every three weeks.",
    "Platinum-resistant high-grade serous cancer of the ovary, fallopian tube or abdominal lining.",
    "Tumour testing must show high levels of folate receptor alpha (FRα).",
    "Can the team use my existing tumour sample for the FRα test?"
  ],
  "NCT06673017": [
    "Tests PTM-101 alongside chemotherapy for pancreatic cancer.",
    "Looks for a dose that can be given safely.",
    "Previously untreated pancreatic ductal adenocarcinoma (PDAC).",
    "The tumour must be difficult to remove or locally advanced. Scans help the team assess this.",
    "Which scans should the surgical team review?"
  ],
  "NCT07555587": [
    "Plans to test NRT6008 alongside chemotherapy.",
    "Will check safety and early signs of benefit.",
    "Pancreatic ductal adenocarcinoma confirmed by a tissue or cell test.",
    "The cancer must be locally advanced and considered unsuitable for surgery.",
    "When will the local team know whether screening can start?"
  ],
  "ACTRN12621000901808": [
    "Tests pembrolizumab before surgery for skin cancer.",
    "Looks at whether less surgery or radiotherapy may be needed.",
    "Locally advanced cutaneous squamous cell carcinoma (cSCC) that can be removed by surgery.",
    "The team checks whether radiotherapy would normally be needed after surgery.",
    "When would the team need to review my planned surgery?"
  ],
  "ACTRN12625000197437": [
    "Plans to study cemiplimab for skin cancer that has spread along large nerves.",
    "Scans will track changes during treatment.",
    "Stage III or IV cutaneous squamous cell carcinoma of the head or neck.",
    "The team checks symptoms or scans for spread along named nerves.",
    "Which local hospital will review scans when screening starts?"
  ],
  "NCT06731478": [
    "Compares first treatments for advanced stomach cancer.",
    "Tests trastuzumab deruxtecan combinations against a trastuzumab combination.",
    "HER2-positive stomach cancer or cancer where the food pipe meets the stomach, which cannot be removed or has spread.",
    "The team checks prior treatment for advanced disease and arranges HER2 and PD-L1 testing.",
    "Can the study lab use my existing biopsy sample?"
  ],
  "NCT06921837": [
    "Tests a medicine called BDC-4182 on its own.",
    "Checks side effects and looks for a dose for further research.",
    "Stomach or gastro-oesophageal cancer that has spread or cannot be removed.",
    "The team checks measurable disease and previous standard treatment or difficulty tolerating it.",
    "Which treatment records and tumour tests do you need?"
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
 window.studyBrief = {
   summary(parent, study) {
     const row=briefs[study.id]
     if(row) bullets(parent,row.slice(0,2),'plain-summary brief-points')
     else add(parent,'p',study.summary,'plain-summary')
   },
   steps(parent, study, fold=true) {
     const row=briefs[study.id]
     if(!row) return
     const panel=add(parent,fold?'details':'div','','brief-panel')
     if(fold) {
       const toggle=add(panel,'summary','Eligibility & next steps')
       toggle.setAttribute('aria-label','Eligibility & next steps for '+study.name)
     }
     const closed=['Completed','Stopped early','Active, not recruiting','In follow-up, not recruiting'].includes(study.studyStatus)
     const planned=study.studyStatus==='Not yet recruiting'
     add(panel,'h4',closed?'Who the study was for':'Eligibility criteria')
     bullets(panel,row.slice(2,4),'brief-points')
     add(panel,'small',closed?'Selected criteria only. This study is closed to new participants.':'These are some of the criteria. Only the study team can confirm eligibility.')
     add(panel,'h4','Next steps')
     const first=closed?'Ask your care team about similar studies that are open.':
       planned?'Ask your care team to check for a start date. Recruitment has not started.':
       'Ask your care team to check whether your local hospital is accepting people for this study group.'
     const list=add(panel,'ol','','brief-points')
     add(list,'li',first)
     add(list,'li','Quote '+study.id+' and ask “'+row[4]+'”')
   }
 }
})()
