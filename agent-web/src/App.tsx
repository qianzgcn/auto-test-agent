import {
  DeleteOutlined,
  EditOutlined,
  HistoryOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  PushpinFilled,
  PushpinOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import { useMutation } from '@tanstack/react-query'
import { Button, Popconfirm, Select, Space, Table, Tag, Typography, message } from 'antd'
import type { TableColumnsType } from 'antd'
import { useEffect, useState } from 'react'
import { casesApi, runsApi } from './api/client'
import type { CaseCreate, Project, ProjectCreate, TestCase } from './api/types'
import { CaseDetailDrawer } from './components/CaseDetailDrawer'
import { CaseFormModal } from './components/CaseFormModal'
import { ProjectModal } from './components/ProjectModal'
import {
  useCases,
  useCreateCase,
  useDeleteCase,
  usePinCase,
  useUnpinCase,
  useUpdateCase,
} from './hooks/useCases'
import {
  useCreateProject,
  useDeleteProject,
  useProjects,
  useUpdateProject,
} from './hooks/useProjects'

/** 主页：项目切换 + 用例表格 + 固化/运行/历史操作 + 详情抽屉。 */
export default function App() {
  const { data: projects = [], isLoading: projLoading } = useProjects()
  const [projectId, setProjectId] = useState<number | undefined>(undefined)
  // 项目列表加载后默认选第一个
  useEffect(() => {
    if (projectId == null && projects.length) setProjectId(projects[0].id)
  }, [projects, projectId])

  const currentProject = projects.find((p) => p.id === projectId)

  // ---- 项目 ----
  const [projModalOpen, setProjModalOpen] = useState(false)
  const [editingProj, setEditingProj] = useState<Project | null>(null)
  const createProjMut = useCreateProject()
  const updateProjMut = useUpdateProject()
  const deleteProjMut = useDeleteProject()

  // ---- 用例 ----
  const { data: cases = [], isLoading } = useCases(projectId)
  const createMut = useCreateCase(projectId)
  const updateMut = useUpdateCase(projectId)
  const deleteMut = useDeleteCase(projectId)
  const pinMut = usePinCase(projectId)
  const unpinMut = useUnpinCase(projectId)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<TestCase | null>(null)

  // ---- 详情抽屉 ----
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailCaseId, setDetailCaseId] = useState<number | null>(null)
  const [detailRunId, setDetailRunId] = useState<number | null>(null)

  const openDetail = (caseId: number, runId: number | null) => {
    setDetailCaseId(caseId)
    setDetailRunId(runId)
    setDetailOpen(true)
  }

  // 触发运行（智能：已固化走固化脚本，否则 AI 生成）
  const triggerMut = useMutation({
    mutationFn: (caseId: number) => runsApi.trigger(caseId),
    onSuccess: (data, caseId) => {
      message.success('已提交，后台生成与运行中')
      openDetail(caseId, data.run_id)
    },
    onError: (e: Error) => message.error(e.message),
  })

  // 强制重新生成脚本（刷新固化）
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
    if (editingProj) {
      updateProjMut.mutate({ id: editingProj.id, body: values }, { onSuccess: onDone })
    } else {
      createProjMut.mutate(values, {
        onSuccess: (p) => {
          setProjectId(p.id)
          onDone()
        },
      })
    }
  }

  const handleSubmit = (values: CaseCreate) => {
    const onDone = () => setModalOpen(false)
    if (editing) updateMut.mutate({ id: editing.id, body: values }, { onSuccess: onDone })
    else createMut.mutate(values, { onSuccess: onDone })
  }

  const columns: TableColumnsType<TestCase> = [
    { title: 'ID', dataIndex: 'id', width: 56 },
    { title: '用例名', dataIndex: 'name' },
    {
      title: '固化',
      dataIndex: 'pinned',
      width: 96,
      render: (p: boolean) =>
        p ? (
          <Tag color="blue" icon={<PushpinFilled />}>已固化</Tag>
        ) : (
          <Tag>未固化</Tag>
        ),
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      width: 170,
      render: (v: string) => new Date(v).toLocaleString(),
    },
    {
      title: '操作',
      width: 380,
      render: (_, c) => (
        <Space size="small" wrap>
          <Button
            type="link"
            size="small"
            icon={<PlayCircleOutlined />}
            loading={triggerMut.isPending}
            onClick={() => triggerMut.mutate(c.id)}
          >
            {c.pinned ? '运行(固化)' : '运行'}
          </Button>
          <Button
            type="link"
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => openDetail(c.id, null)}
          >
            详情
          </Button>
          {c.pinned ? (
            <Button
              type="link"
              size="small"
              icon={<PushpinOutlined />}
              onClick={() => unpinMut.mutate(c.id)}
            >
              取消固化
            </Button>
          ) : (
            c.pinned_script_path && (
              <Button
                type="link"
                size="small"
                icon={<PushpinOutlined />}
                onClick={() => pinMut.mutate(c.id)}
              >
                固化
              </Button>
            )
          )}
          <Popconfirm
            title="强制重新生成脚本？"
            description="走 AI 重新探测生成，成功后刷新固化脚本。"
            onConfirm={() => regenMut.mutate(c.id)}
          >
            <Button
              type="link"
              size="small"
              icon={<ReloadOutlined />}
              loading={regenMut.isPending}
            >
              更新脚本
            </Button>
          </Popconfirm>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setEditing(c)
              setModalOpen(true)
            }}
          >
            编辑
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
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: 24 }}>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          自动化测试 Agent
        </Typography.Title>
        <Space>
          <Select
            style={{ width: 220 }}
            placeholder="选择项目"
            value={projectId}
            loading={projLoading}
            onChange={setProjectId}
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
          />
          <Button
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingProj(null)
              setProjModalOpen(true)
            }}
          >
            新建项目
          </Button>
          {currentProject && (
            <>
              <Button
                onClick={() => {
                  setEditingProj(currentProject)
                  setProjModalOpen(true)
                }}
              >
                编辑项目
              </Button>
              <Popconfirm
                title={`删除项目「${currentProject.name}」及其所有用例？`}
                onConfirm={() => {
                  deleteProjMut.mutate(currentProject.id)
                  setProjectId(undefined)
                }}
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
        <Button
          type="primary"
          icon={<PlusOutlined />}
          disabled={!projectId}
          onClick={() => {
            setEditing(null)
            setModalOpen(true)
          }}
        >
          新建用例
        </Button>
      </Space>

      <Table<TestCase>
        rowKey="id"
        loading={isLoading}
        dataSource={cases}
        columns={columns}
        pagination={{ pageSize: 10 }}
        locale={{
          emptyText: projectId ? '该项目下还没有用例' : '请先选择或新建项目',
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
        loading={createMut.isPending || updateMut.isPending}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />

      <CaseDetailDrawer
        open={detailOpen}
        caseId={detailCaseId}
        initialRunId={detailRunId}
        onClose={() => setDetailOpen(false)}
      />
    </div>
  )
}
