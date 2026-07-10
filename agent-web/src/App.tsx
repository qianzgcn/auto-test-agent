import {
  DeleteOutlined,
  FileTextOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  SettingOutlined,
} from '@ant-design/icons'
import { useMutation } from '@tanstack/react-query'
import { Button, Popconfirm, Select, Space, Table, Tag, Typography, message } from 'antd'
import type { TableColumnsType } from 'antd'
import { useEffect, useState } from 'react'
import { casesApi, runsApi } from './api/client'
import type { CaseCreate, CaseUpdate, Project, ProjectCreate, TestCase } from './api/types'
import { CaseDetailDrawer } from './components/CaseDetailDrawer'
import { CaseFormModal } from './components/CaseFormModal'
import { GroupModal } from './components/GroupModal'
import { LogDrawer } from './components/LogDrawer'
import { ProjectModal } from './components/ProjectModal'
import {
  useCases,
  useCreateCase,
  useDeleteCase,
  useUpdateCase,
} from './hooks/useCases'
import { useGroups } from './hooks/useGroups'
import {
  useCreateProject,
  useDeleteProject,
  useProjects,
  useUpdateProject,
} from './hooks/useProjects'
import { formatDuration, runStatusMeta } from './utils/format'

/** 主页：项目切换 + 分组筛选 + 用例表格（聚合状态/耗时）+ 详情/日志抽屉。 */
export default function App() {
  const { data: projects = [], isLoading: projLoading } = useProjects()
  const [projectId, setProjectId] = useState<number | undefined>(undefined)
  useEffect(() => {
    if (projectId == null && projects.length) setProjectId(projects[0].id)
  }, [projects, projectId])
  const currentProject = projects.find((p) => p.id === projectId)

  // 分组
  const { data: groups = [] } = useGroups(projectId)
  const [groupFilter, setGroupFilter] = useState<number | undefined>(undefined)
  const [groupModalOpen, setGroupModalOpen] = useState(false)

  // 项目管理
  const [projModalOpen, setProjModalOpen] = useState(false)
  const [editingProj, setEditingProj] = useState<Project | null>(null)
  const createProjMut = useCreateProject()
  const updateProjMut = useUpdateProject()
  const deleteProjMut = useDeleteProject()

  // 用例
  const { data: cases = [], isLoading } = useCases(projectId)
  const createMut = useCreateCase(projectId)
  const updateMut = useUpdateCase(projectId)
  const deleteMut = useDeleteCase(projectId)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<TestCase | null>(null)

  // 详情抽屉 + 日志抽屉
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailCaseId, setDetailCaseId] = useState<number | null>(null)
  const [detailRunId, setDetailRunId] = useState<number | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [logCaseId, setLogCaseId] = useState<number | null>(null)

  const openDetail = (caseId: number, runId: number | null) => {
    setDetailCaseId(caseId)
    setDetailRunId(runId)
    setDetailOpen(true)
  }
  const openLog = (caseId: number) => {
    setLogCaseId(caseId)
    setLogOpen(true)
  }
  const openEdit = (caseId: number) => {
    setEditing(cases.find((x) => x.id === caseId) ?? null)
    setModalOpen(true)
  }

  const triggerMut = useMutation({
    mutationFn: (caseId: number) => runsApi.trigger(caseId),
    onSuccess: (data, caseId) => {
      message.success('已提交，后台生成与运行中')
      openDetail(caseId, data.run_id)
    },
    onError: (e: Error) => message.error(e.message),
  })
  const regenMut = useMutation({
    mutationFn: (caseId: number) => casesApi.regenerate(caseId),
    onSuccess: (data, caseId) => {
      message.success(data.message)
      openDetail(caseId, data.run_id)
    },
    onError: (e: Error) => message.error(e.message),
  })

  const handleProjSubmit = (values: ProjectCreate) => {
    const onDone = () => setProjModalOpen(false)
    if (editingProj)
      updateProjMut.mutate({ id: editingProj.id, body: values }, { onSuccess: onDone })
    else
      createProjMut.mutate(values, { onSuccess: (p) => { setProjectId(p.id); onDone() } })
  }
  const handleSubmit = (values: CaseCreate | CaseUpdate) => {
    const onDone = () => setModalOpen(false)
    if (editing)
      updateMut.mutate({ id: editing.id, body: values as CaseUpdate }, { onSuccess: onDone })
    else createMut.mutate(values as CaseCreate, { onSuccess: onDone })
  }

  const filteredCases =
    groupFilter == null ? cases : cases.filter((c) => c.group_id === groupFilter)

  const columns: TableColumnsType<TestCase> = [
    {
      title: '用例名',
      dataIndex: 'name',
      render: (name: string, c) => (
        <Button
          type="link"
          style={{ padding: 0, height: 'auto' }}
          onClick={() => openDetail(c.id, null)}
        >
          {name}
        </Button>
      ),
    },
    {
      title: '分组',
      dataIndex: 'group_name',
      width: 110,
      render: (v: string | null) => v ?? '-',
    },
    {
      title: '需生成脚本',
      dataIndex: 'need_generate',
      width: 110,
      render: (v: boolean) => (
        <Tag color={v ? 'orange' : 'default'}>{v ? '是' : '否'}</Tag>
      ),
    },
    {
      title: '状态',
      width: 100,
      render: (_, c) => {
        const m = runStatusMeta(c.last_run_status)
        return <Tag color={m.color}>{m.label}</Tag>
      },
    },
    {
      title: '生成耗时',
      width: 92,
      render: (_, c) => formatDuration(c.last_generate_duration_ms),
    },
    {
      title: '运行耗时',
      width: 92,
      render: (_, c) => formatDuration(c.last_run_duration_ms),
    },
    {
      title: '最近运行',
      dataIndex: 'last_run_at',
      width: 160,
      render: (v: string | null) => (v ? new Date(v).toLocaleString() : '-'),
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      width: 160,
      render: (v: string) => new Date(v).toLocaleString(),
    },
    {
      title: '操作',
      width: 200,
      render: (_, c) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<PlayCircleOutlined />}
            loading={triggerMut.isPending}
            onClick={() => triggerMut.mutate(c.id)}
          >
            运行
          </Button>
          <Button
            type="link"
            size="small"
            icon={<FileTextOutlined />}
            onClick={() => openLog(c.id)}
          >
            日志
          </Button>
          <Popconfirm title="确认删除该用例？" onConfirm={() => deleteMut.mutate(c.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ maxWidth: 1400, margin: '0 auto', padding: 24 }}>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          自动化测试 Agent
        </Typography.Title>
        <Space>
          <Select
            style={{ width: 200 }}
            placeholder="选择项目"
            value={projectId}
            loading={projLoading}
            onChange={setProjectId}
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
          />
          <Button
            icon={<PlusOutlined />}
            onClick={() => { setEditingProj(null); setProjModalOpen(true) }}
          >
            新建项目
          </Button>
          {currentProject && (
            <>
              <Button onClick={() => { setEditingProj(currentProject); setProjModalOpen(true) }}>
                编辑项目
              </Button>
              <Popconfirm
                title={`删除项目「${currentProject.name}」及所有用例？`}
                onConfirm={() => { deleteProjMut.mutate(currentProject.id); setProjectId(undefined) }}
              >
                <Button danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </>
          )}
        </Space>
      </Space>

      {currentProject && (
        <Typography.Paragraph type="secondary" style={{ margin: '0 0 12px' }}>
          被测页面：<Typography.Text code>{currentProject.base_url}</Typography.Text>
        </Typography.Paragraph>
      )}

      <Space style={{ marginBottom: 12 }}>
        <Select
          style={{ width: 160 }}
          allowClear
          placeholder="按分组筛选"
          value={groupFilter}
          onChange={setGroupFilter}
          options={groups.map((g) => ({ value: g.id, label: g.name }))}
        />
        <Button
          icon={<SettingOutlined />}
          disabled={!projectId}
          onClick={() => setGroupModalOpen(true)}
        >
          分组管理
        </Button>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          disabled={!projectId}
          onClick={() => { setEditing(null); setModalOpen(true) }}
        >
          新建用例
        </Button>
      </Space>

      <Table<TestCase>
        rowKey="id"
        loading={isLoading}
        dataSource={filteredCases}
        columns={columns}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          showTotal: (t) => `共 ${t} 条`,
        }}
        locale={{
          emptyText: projectId ? '没有符合条件的用例' : '请先选择或新建项目',
        }}
      />

      <ProjectModal
        open={projModalOpen}
        editing={editingProj}
        loading={createProjMut.isPending || updateProjMut.isPending}
        onCancel={() => setProjModalOpen(false)}
        onSubmit={handleProjSubmit}
      />
      <CaseFormModal
        open={modalOpen}
        editing={editing}
        groups={groups}
        loading={createMut.isPending || updateMut.isPending}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />
      <GroupModal
        open={groupModalOpen}
        projectId={projectId}
        onCancel={() => setGroupModalOpen(false)}
      />
      <LogDrawer open={logOpen} caseId={logCaseId} onClose={() => setLogOpen(false)} />
      <CaseDetailDrawer
        open={detailOpen}
        caseId={detailCaseId}
        initialRunId={detailRunId}
        onClose={() => setDetailOpen(false)}
        onEdit={openEdit}
        onRegenerate={(id) => regenMut.mutate(id)}
      />
    </div>
  )
}
