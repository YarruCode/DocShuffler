// =====================================================================
// 3. Findings model
// =====================================================================
const RANK={bad:3,warn:2,info:1,ok:0};
function finding(id,severity,label,explanation,evidence,heuristic){
  return {id,severity,label,explanation,evidence:evidence||'',heuristic:!!heuristic};
}

