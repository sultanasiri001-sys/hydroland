import {useState} from 'react';
import {useLocalSearchParams} from 'expo-router';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {query, roles, Row, rows, text} from './product-model';
import {safeReturnTo} from './navigation';
import {Choices, Paragraph, Resource, Screen, SignIn} from './product-ui';
import {agentsApi} from './product-agents-client';
import {AgentsRuntime} from './product-agents-runtime';
import {AgentTasks} from './product-agents-tasks';
import {AgentReviews, AgentSources} from './product-agents-reviews';
import {AgentReports} from './product-agents-reports';

const views = ['CATALOG', 'TASKS', 'REVIEWS', 'SOURCES', 'REPORTS'];
export default function Agents() {
  const {profile, authKey, t} = useProduct(), params = useLocalSearchParams<{view?: string; agentKey?: string; taskId?: string; cycleId?: string}>();
  const view = text(params.view, ''), agentKey = text(params.agentKey, ''), taskId = text(params.taskId, ''), cycleId = text(params.cycleId, '');
  return <Screen testID="agents-screen" title={t('الوكلاء وتقارير الإدارات', 'Agents and department reports')}>{profile ? roles(profile).includes('ADMIN') ? <AgentsWorkspace key={JSON.stringify([authKey, view, agentKey, taskId, cycleId])} initialView={view} initialAgent={agentKey} initialTask={taskId} initialCycle={cycleId}/> : <Paragraph>{t('تتطلب هذه المساحة صلاحية إدارة فعّالة. المصادر والتقارير المخصصة للمالك تخضع لفحص مستقل.', 'This workspace requires active administration authority. Owner-only sources and reports have a separate access check.')}</Paragraph> : <SignIn returnTo={safeReturnTo('/agents' + query({view, agentKey, taskId, cycleId}))}/>}</Screen>;
}
function AgentsWorkspace({initialView, initialAgent, initialTask, initialCycle}: {initialView: string; initialAgent: string; initialTask: string; initialCycle: string}) {
  const {t} = useProduct(), data = useProductResource(signal => agentsApi.catalog(signal)), [view, setView] = useState(views.includes(initialView) ? initialView : initialTask ? 'REVIEWS' : initialCycle ? 'REPORTS' : 'CATALOG'), [agentKey, setAgent] = useState(initialAgent), [taskId, setTask] = useState(initialTask);
  const refresh = () => void data.refresh(), openTasks = (agent: Row) => {setAgent(text(agent.key)); setView('TASKS');}, openReview = (id: string) => {setTask(id); setView('REVIEWS');};
  return <Resource {...data} retry={refresh}>{data.data ? <><Choices testID="agents-view" label={t('مساحة العمل', 'Workspace')} value={view} options={[{value: 'CATALOG', label: t('التشغيل والتكلفة', 'Operations and cost')}, {value: 'TASKS', label: t('المهام المحفوظة', 'Saved tasks')}, {value: 'REVIEWS', label: t('ملفات مراجعة الحوكمة', 'Governance review files')}, {value: 'SOURCES', label: t('مصادر الإدارات', 'Department sources')}, {value: 'REPORTS', label: t('دورات التقارير', 'Report cycles')}]} onChange={setView}/>
    {view === 'CATALOG' ? <AgentsRuntime catalog={data.data} refresh={refresh} openTasks={openTasks}/> : view === 'TASKS' ? <AgentTasks catalog={data.data} initialAgentKey={agentKey || text(rows(data.data)[0]?.key, '')} refreshCatalog={refresh} openReview={openReview}/> : view === 'REVIEWS' ? <AgentReviews key={taskId} initialTaskId={taskId} openReview={openReview}/> : view === 'SOURCES' ? <AgentSources/> : <AgentReports initialCycleId={initialCycle} openReview={openReview}/>}</> : null}</Resource>;
}
