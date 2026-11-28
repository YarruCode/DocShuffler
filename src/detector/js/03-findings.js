// =====================================================================
// 3. Findings model
// =====================================================================
const RANK={bad:3,warn:2,info:1,ok:0};
function finding(id,severity,vars,heuristic){
  const v=vars||{};
  const k='find.'+id+'.';
  return {
    id, severity,
    label: I18N.t(k+'label',v),
    explanation: I18N.has(k+'expl')?I18N.t(k+'expl',v):'',
    evidence: I18N.has(k+'ev')?I18N.t(k+'ev',v):'',
    heuristic: !!heuristic
  };
}

