import {
  DeleteOutlined,
  EditOutlined,
  PlayCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { useMutation } from '@tanstack/react-query'
import { Button, Popconfirm, Space, Table, Typography, message } from 'antd'
import type { TableColumnsType } from 'antd'
import { useState } from 'react'
import { runsApi } from './api/client'
import type { CaseCreate, RunOut, TestCase } from './api/types'
import { CaseFormModal } from './components/CaseFormModal'
import { RunDrawer } from './components/RunDrawer'
import {
  useCases,
  useCreateCase,
  useDeleteCase,
  useUpdateCase,
} from './hooks/useCases'
import { useRun } from './hooks/useRun'

/** 用例管理主页：表格 + 新建/编辑模态 + 运行结果抽屉。 */
export default function App() {
  const { data: cases = [], isLoading } = useCases()
  const createMut = useCreateCase()
  const updateMut = useUpdateCase()
  const deleteMut = useDeleteCase()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<TestCase | null>(null)
  const [runId, setRunId] = useState<number | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  // 轮询当前 run 的状态（抽屉据此实时刷新）
  const runQuery = useRun(runId)
  const run: RunOut | undefined = runQuery.data

  const triggerMut = useMutation({
    mutationFn: (caseId: number) => runsApi.trigger(caseId),
    onSuccess: (data) => {
      setRunId(data.run_id)
      setDrawerOpen(true)
      message.success('已提交，后台生成与运行中')
    },
    onError: (e: Error) => message.error(e.message),
  })

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }
  const openEdit = (c: TestCase) => {
    setEditing(c)
    setModalOpen(true)
  }

  const handleSubmit = (values: CaseCreate) => {
    const onDone = () => setModalOpen(false)
    if (editing) updateMut.mutate({ id: editing.id, body: values }, { onSuccess: onDone })
    else createMut.mutate(values, { onSuccess: onDone })
  }

  const columns: TableColumnsType<TestCase> = [
    { title: 'ID', dataIndex: 'id', width: 64 },
    { title: '用例名', dataIndex: 'name' },
    { title: '目标页面', dataIndex: 'target_url', ellipsis: true },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      width: 180,
      render: (v: string) => new Date(v).toLocaleString(),
    },
    {
      title: '操作',
      width: 230,
      render: (_, c) => (
        <Space>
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
            icon={<EditOutlined />}
            onClick={() => openEdit(c)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除该用例？"
            onConfirm={() => deleteMut.mutate(c.id)}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: 24 }}>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          自动化测试 Agent
        </Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          新建用例
        </Button>
      </Space>

      <Table<TestCase>
        rowKey="id"
        loading={isLoading}
        dataSource={cases}
        columns={columns}
        pagination={{ pageSize: 10 }}
      />

      <CaseFormModal
        open={modalOpen}
        editing={editing}
        loading={createMut.isPending || updateMut.isPending}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />

      <RunDrawer open={drawerOpen} run={run} onClose={() => setDrawerOpen(false)} />
    </div>
  )
}
