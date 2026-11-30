import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, useLocation, Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import chatService from '../services/chatService';
import tripService from '../services/tripService';
import destinationService from '../services/destinationService';
import { getSocket } from '../services/socket';
import ConfirmModal from '../components/ConfirmModal';
import { toast } from '../utils/toast';
import {
  MessageSquare,
  Users,
  Plus,
  UserPlus,
  Send,
  Search,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Image as ImageIcon,
  MoreVertical,
  Paperclip,
  MapPin,
  Smile,
  Edit3,
  LogOut,
  ExternalLink,
  ChevronUp,
  ChevronDown,
  Copy,
  Check,
  Link2,
  QrCode,
  BookOpen,
} from 'lucide-react';

export default function ChatPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const [groups, setGroups] = useState([]);
  const [pendingInvites, setPendingInvites] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [messageInput, setMessageInput] = useState('');
  const [groupSearch, setGroupSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Header & Composer Feature States
  const [showMsgSearch, setShowMsgSearch] = useState(false);
  const [msgSearchTerm, setMsgSearchTerm] = useState('');
  const [searchMatchIndex, setSearchMatchIndex] = useState(0);
  const messageRefs = useRef({});
  const [showGroupMenu, setShowGroupMenu] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameInput, setRenameInput] = useState('');
  const [showMediaModal, setShowMediaModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareMode, setShareMode] = useState('message'); // 'message' | 'group_pin'
  const [shareTab, setShareTab] = useState('trips'); // 'trips' | 'destinations'
  const [shareTrips, setShareTrips] = useState([]);
  const [shareDestinations, setShareDestinations] = useState([]);
  const [loadingShareData, setLoadingShareData] = useState(false);
  const [sendingShareId, setSendingShareId] = useState(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const chatImageInputRef = useRef(null);
  const groupMenuRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const messagesCacheRef = useRef({});

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (groupMenuRef.current && !groupMenuRef.current.contains(e.target)) {
        setShowGroupMenu(false);
      }
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target)) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Modal Tạo nhóm mới (E2E UI_24)
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Modal Thêm thành viên (E2E UI_24)
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [memberIdentifier, setMemberIdentifier] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [memberModalMsg, setMemberModalMsg] = useState('');
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);
  const [showLeaveGroupConfirm, setShowLeaveGroupConfirm] = useState(false);
  const [leavingGroup, setLeavingGroup] = useState(false);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Tải danh sách nhóm chat ban đầu
  useEffect(() => {
    if (!user) {
      navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
      return;
    }

    const fetchGroups = async () => {
      setLoadingGroups(true);
      try {
        const joinGroupId = searchParams.get('joinGroup');
        let joinedGroup = null;
        if (joinGroupId) {
          try {
            const joinRes = await chatService.joinGroupByLink(joinGroupId);
            if (joinRes?.success && joinRes.data) {
              joinedGroup = joinRes.data;
            }
          } catch (joinErr) {
            setErrorMsg(joinErr.message || 'Không thể tham gia nhóm từ liên kết mời.');
          } finally {
            setSearchParams({}, { replace: true });
          }
        }

        const [res, invRes] = await Promise.all([
          chatService.getMyGroups(),
          chatService.getPendingInvitations().catch(() => null),
        ]);
        if (res.success && Array.isArray(res.data)) {
          setGroups(res.data);
          if (joinedGroup) {
            const matched = res.data.find((g) => g.id === joinedGroup.id) || joinedGroup;
            setSelectedGroup(matched);
          } else if (res.data.length > 0) {
            setSelectedGroup(res.data[0]);
          }
        } else if (joinedGroup) {
          setGroups([joinedGroup]);
          setSelectedGroup(joinedGroup);
        }
        if (invRes?.success && Array.isArray(invRes.data)) {
          setPendingInvites(invRes.data);
        }
      } catch (err) {
        setErrorMsg(err.message || 'Không thể tải danh sách nhóm chat.');
      } finally {
        setLoadingGroups(false);
      }
    };

    fetchGroups();
  }, [user, navigate]);

  const handleRespondInvite = async (groupId, action) => {
    try {
      await chatService.respondInvitation(groupId, action);
      setPendingInvites((prev) => prev.filter((g) => g.id !== groupId));
      if (action === 'accept') {
        const res = await chatService.getMyGroups();
        if (res.success && Array.isArray(res.data)) {
          setGroups(res.data);
          const joined = res.data.find((g) => g.id === groupId);
          if (joined) setSelectedGroup(joined);
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Không thể xử lý lời mời nhóm.');
    }
  };

  const handleOpenShareModal = async (initialTab = 'trips', mode = 'message') => {
    setShareMode(mode);
    setShareTab(initialTab);
    setShowShareModal(true);
    if (shareTrips.length > 0 && shareDestinations.length > 0) return;
    setLoadingShareData(true);
    try {
      const [tripsRes, destRes] = await Promise.all([
        tripService.getMyTrips().catch(() => null),
        destinationService.getDestinations({ limit: 15 }).catch(() => null),
      ]);
      if (tripsRes?.success && Array.isArray(tripsRes.data)) setShareTrips(tripsRes.data);
      if (destRes?.success && Array.isArray(destRes.data)) setShareDestinations(destRes.data);
    } finally {
      setLoadingShareData(false);
    }
  };

  const handlePinGroupItinerary = async (trip) => {
    if (!selectedGroup || sendingShareId) return;
    setSendingShareId(`pin_${trip.id}`);
    try {
      const res = await chatService.setGroupItinerary(selectedGroup.id, trip.id);
      if (res?.success) {
        const pinned = res.data?.lich_trinh || null;
        setGroups((prev) =>
          prev.map((g) => (g.id === selectedGroup.id ? { ...g, lich_trinh: pinned, lich_trinh_id: pinned?.id || null } : g))
        );
        setSelectedGroup((prev) =>
          prev ? { ...prev, lich_trinh: pinned, lich_trinh_id: pinned?.id || null } : prev
        );
        setShowShareModal(false);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Không thể gắn lịch trình nhóm.');
      setShowShareModal(false);
    } finally {
      setSendingShareId(null);
    }
  };

  const handleSendShareCard = async (type, item) => {
    if (!selectedGroup || sendingShareId) return;
    const alreadyShared = messages.some(
      (m) => m.loai_tin_nhan === type && m.tep_dinh_kem?.id?.toString() === item.id?.toString()
    );
    if (alreadyShared) return;

    setSendingShareId(`${type}_${item.id}`);
    try {
      const payload =
        type === 'lich_trinh'
          ? {
              noi_dung: `Đã chia sẻ lịch trình: ${item.ten_lich_trinh}`,
              loai_tin_nhan: 'lich_trinh',
              tep_dinh_kem: {
                id: item.id,
                ten: item.ten_lich_trinh,
                subtitle: item.tinh_thanh?.ten_tinh_thanh || `${item.so_ngay || 1} ngày`,
              },
            }
          : {
              noi_dung: `Đã chia sẻ địa điểm: ${item.ten_dia_diem}`,
              loai_tin_nhan: 'dia_diem',
              tep_dinh_kem: {
                id: item.id,
                ten: item.ten_dia_diem,
                subtitle: item.tinh_thanh?.ten_tinh_thanh || item.dia_chi || '',
                anh_dai_dien: item.anh_dai_dien || '',
              },
            };
      const res = await chatService.sendMessageRest(selectedGroup.id, payload);
      if (res?.success && res.data) {
        const sent = res.data;
        setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
        setGroups((prev) =>
          prev.map((g) =>
            g.id === selectedGroup.id
              ? {
                  ...g,
                  tin_nhan_cuoi: {
                    id: sent.id,
                    noi_dung: sent.noi_dung,
                    loai_tin_nhan: sent.loai_tin_nhan,
                    created_at: sent.created_at,
                    nguoi_gui: sent.nguoi_gui,
                  },
                }
              : g
          )
        );
        setTimeout(scrollToBottom, 80);
      }
      setShowShareModal(false);
    } catch (err) {
      setErrorMsg(err.message || 'Không thể chia sẻ vào nhóm.');
      setShowShareModal(false);
    } finally {
      setSendingShareId(null);
    }
  };

  const handleUploadChatImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedGroup) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Chỉ chấp nhận file hình ảnh (JPG, PNG, WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Hình ảnh không được vượt quá 5MB.');
      return;
    }
    setUploadingImage(true);
    try {
      const res = await chatService.uploadChatImage(selectedGroup.id, file);
      if (res?.success && res.data) {
        const sent = res.data;
        setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
        setGroups((prev) =>
          prev.map((g) =>
            g.id === selectedGroup.id
              ? {
                  ...g,
                  tin_nhan_cuoi: {
                    id: sent.id,
                    noi_dung: sent.noi_dung,
                    loai_tin_nhan: sent.loai_tin_nhan,
                    created_at: sent.created_at,
                    nguoi_gui: sent.nguoi_gui,
                  },
                }
              : g
          )
        );
        setTimeout(scrollToBottom, 80);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Không thể gửi hình ảnh.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleRenameGroup = async (e) => {
    e.preventDefault();
    if (!selectedGroup || !renameInput.trim()) return;
    try {
      const res = await chatService.renameGroup(selectedGroup.id, renameInput.trim());
      if (res.success) {
        const nextName = res.data?.ten_nhom || renameInput.trim();
        setGroups((prev) => prev.map((g) => (g.id === selectedGroup.id ? { ...g, ten_nhom: nextName } : g)));
        setSelectedGroup((prev) => (prev ? { ...prev, ten_nhom: nextName } : prev));
        setShowRenameModal(false);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Không thể đổi tên nhóm.');
    }
  };

  const handleLeaveGroup = () => {
    if (!selectedGroup) return;
    setShowLeaveGroupConfirm(true);
  };

  const handleConfirmLeaveGroup = async () => {
    if (!selectedGroup) return;
    setLeavingGroup(true);
    try {
      await chatService.leaveGroup(selectedGroup.id);
      const remaining = groups.filter((g) => g.id !== selectedGroup.id);
      setGroups(remaining);
      setSelectedGroup(remaining[0] || null);
      setShowGroupMenu(false);
      setShowLeaveGroupConfirm(false);
      toast.success('Đã rời khỏi nhóm trò chuyện.');
    } catch (err) {
      setErrorMsg(err.message || 'Không thể rời nhóm.');
    } finally {
      setLeavingGroup(false);
    }
  };

  // Khi chọn nhóm: lấy lịch sử tin nhắn & join room Socket.io
  useEffect(() => {
    if (!selectedGroup || !user) return;

    const socket = getSocket();
    const groupId = selectedGroup.id;

    const fetchMessages = async () => {
      const cached = messagesCacheRef.current[groupId];
      if (cached) {
        setMessages(cached);
        setLoadingMessages(false);
        setTimeout(scrollToBottom, 40);
      } else {
        setLoadingMessages(true);
      }
      setErrorMsg('');
      try {
        const res = await chatService.getMessages(groupId);
        if (res.success && Array.isArray(res.data)) {
          messagesCacheRef.current[groupId] = res.data;
          setMessages(res.data);
          if (!cached) setTimeout(scrollToBottom, 80);
        }
      } catch (err) {
        if (!cached) {
          setErrorMsg(err.message || 'Không thể tải lịch sử tin nhắn của nhóm.');
        }
      } finally {
        setLoadingMessages(false);
      }
    };

    fetchMessages();

    // Tham gia room chat qua Socket.io (kèm userId để BE kiểm tra bảo mật)
    socket.emit('join_group', { groupId, userId: user.id });

    const handleNewMessage = (incomingMsg) => {
      if (incomingMsg.nhom_id?.toString() === groupId.toString()) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === incomingMsg.id)) return prev;
          const next = [...prev, incomingMsg];
          messagesCacheRef.current[groupId] = next;
          return next;
        });
        setGroups((prev) =>
          prev.map((g) =>
            g.id === groupId
              ? {
                  ...g,
                  tin_nhan_cuoi: {
                    id: incomingMsg.id,
                    noi_dung: incomingMsg.noi_dung,
                    created_at: incomingMsg.created_at,
                    nguoi_gui: incomingMsg.nguoi_gui,
                  },
                }
              : g
          )
        );
        setTimeout(scrollToBottom, 80);
      }
    };

    const handleChatError = (err) => {
      setErrorMsg(err.message || 'Lỗi kết nối phòng chat.');
    };

    const handleMemberUpdated = (payload) => {
      if (!payload || payload.groupId?.toString() !== groupId.toString()) return;
      const updateMembers = (members = []) => {
        if (payload.removed_id) {
          return members.filter((tv) => tv.tai_khoan_id?.toString() !== payload.removed_id.toString());
        }
        if (payload.tai_khoan_id && payload.trang_thai) {
          return members.map((tv) =>
            tv.tai_khoan_id?.toString() === payload.tai_khoan_id.toString()
              ? { ...tv, trang_thai: payload.trang_thai }
              : tv
          );
        }
        return members;
      };
      setGroups((prev) =>
        prev.map((g) => (g.id === groupId ? { ...g, thanh_viens: updateMembers(g.thanh_viens) } : g))
      );
      setSelectedGroup((prev) =>
        prev && prev.id === groupId ? { ...prev, thanh_viens: updateMembers(prev.thanh_viens) } : prev
      );
    };

    const handleItineraryUpdated = (payload) => {
      if (!payload || payload.groupId?.toString() !== groupId.toString()) return;
      const pinned = payload.lich_trinh || null;
      setGroups((prev) =>
        prev.map((g) => (g.id === groupId ? { ...g, lich_trinh: pinned, lich_trinh_id: pinned?.id || null } : g))
      );
      setSelectedGroup((prev) =>
        prev && prev.id === groupId ? { ...prev, lich_trinh: pinned, lich_trinh_id: pinned?.id || null } : prev
      );
    };

    socket.on('new_message', handleNewMessage);
    socket.on('chat_error', handleChatError);
    socket.on('group_member_updated', handleMemberUpdated);
    socket.on('group_itinerary_updated', handleItineraryUpdated);

    return () => {
      socket.emit('leave_group', groupId);
      socket.off('new_message', handleNewMessage);
      socket.off('chat_error', handleChatError);
      socket.off('group_member_updated', handleMemberUpdated);
      socket.off('group_itinerary_updated', handleItineraryUpdated);
    };
  }, [selectedGroup?.id, user]);

  // Gửi tin nhắn realtime qua Socket.io
  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!messageInput.trim() || !selectedGroup || !user) return;

    const socket = getSocket();
    socket.emit('send_message', {
      nhom_id: selectedGroup.id,
      nguoi_gui_id: user.id,
      noi_dung: messageInput.trim(),
    });

    setMessageInput('');
  };

  // Tạo nhóm chat mới
  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    setCreatingGroup(true);
    try {
      const res = await chatService.createGroup({
        ten_nhom: newGroupName.trim(),
        thanh_vien_ids: [],
      });
      if (res.success && res.data) {
        setGroups((prev) => [res.data, ...prev]);
        setSelectedGroup(res.data);
        setNewGroupName('');
        setShowCreateGroupModal(false);
      }
    } catch (err) {
      toast.error(err.message || 'Không thể tạo nhóm chat.');
    } finally {
      setCreatingGroup(false);
    }
  };

  // Mở modal thêm thành viên
  const handleOpenAddMember = () => {
    setMemberIdentifier('');
    setMemberModalMsg('');
    setCopiedInviteLink(false);
    setShowAddMemberModal(true);
  };

  const getGroupInviteLink = () => {
    if (!selectedGroup?.id || typeof window === 'undefined') return '';
    return `${window.location.origin}/chat?joinGroup=${selectedGroup.id}`;
  };

  const handleCopyInviteLink = async () => {
    const link = getGroupInviteLink();
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedInviteLink(true);
      setTimeout(() => setCopiedInviteLink(false), 2000);
    } catch {
      const input = document.createElement('input');
      input.value = link;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedInviteLink(true);
      setTimeout(() => setCopiedInviteLink(false), 2000);
    }
  };

  // Thêm thành viên vào nhóm hiện tại
  const handleAddMember = async (payload) => {
    if (!selectedGroup) return;
    setAddingMember(true);
    setMemberModalMsg('');
    try {
      const res = await chatService.addMember(selectedGroup.id, payload);
      if (res.success && res.data) {
        const newMember = res.data;
        setSelectedGroup((prev) => ({
          ...prev,
          thanh_viens: [...(prev.thanh_viens || []), newMember],
        }));
        setGroups((prev) =>
          prev.map((g) =>
            g.id === selectedGroup.id
              ? { ...g, thanh_viens: [...(g.thanh_viens || []), newMember] }
              : g
          )
        );
        setMemberModalMsg(res.message || 'Đã thêm thành viên thành công!');
        setMemberIdentifier('');
      }
    } catch (err) {
      setMemberModalMsg(err.message || 'Không thể thêm thành viên này.');
    } finally {
      setAddingMember(false);
    }
  };

  const filteredGroups = groups.filter((g) =>
    (g.ten_nhom || '').toLowerCase().includes(groupSearch.toLowerCase())
  );

  return (
    <div className="min-h-content bg-surface pb-8">
      {/* Top Subtle Context Bar (Stitch UI_24) */}
      <div className="bg-surface-soft border-b border-slate-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <MessageSquare className="w-3.5 h-3.5 text-brand" />
            <span className="font-semibold text-ink-muted">Cộng đồng du lịch</span>
            <span className="text-slate-300">•</span>
            <span className="font-semibold text-ink">Không gian trò chuyện trực tuyến</span>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-surface text-brand text-[11px] font-semibold shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-brand" />
            Hệ thống đồng bộ trực tiếp
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
        {/* Main Chat Workspace Container (Stitch UI_24) */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-md overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-12rem)] min-h-[620px]">
          {/* CỘT TRÁI: DANH SÁCH NHÓM CHAT (bg-surface-soft) */}
          <aside className="md:col-span-4 bg-surface-soft border-b md:border-b-0 md:border-r border-slate-200/60 flex flex-col h-72 md:h-full overflow-hidden">
            {/* Header & Search */}
            <div className="p-4 space-y-3 shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold text-ink">Hộp thoại</h1>
                  <span className="px-2.5 py-0.5 rounded-full bg-surface-muted text-ink-muted text-xs font-medium">
                    {filteredGroups.length} nhóm
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateGroupModal(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold shadow-2xs transition cursor-pointer"
                  title="Tạo nhóm trò chuyện mới"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tạo nhóm</span>
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={groupSearch}
                  onChange={(e) => setGroupSearch(e.target.value)}
                  placeholder="Tìm kiếm cuộc trò chuyện..."
                  className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-surface rounded-full shadow-2xs text-ink placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                />
              </div>
            </div>

            {/* Pending Group Invitations Banner */}
            {pendingInvites.length > 0 && (
              <div className="px-3 pb-2 space-y-2 shrink-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-brand px-1">
                  Lời mời tham gia ({pendingInvites.length})
                </p>
                {pendingInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-2.5 rounded-2xl bg-white border border-brand/25 shadow-2xs space-y-2"
                  >
                    <p className="text-xs font-bold text-ink truncate">{inv.ten_nhom}</p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRespondInvite(inv.id, 'accept')}
                        className="flex-1 py-1 rounded-full bg-brand hover:bg-brand-hover text-white text-[11px] font-bold cursor-pointer transition"
                      >
                        Chấp nhận
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondInvite(inv.id, 'decline')}
                        className="flex-1 py-1 rounded-full bg-surface-soft hover:bg-surface-muted text-ink-muted text-[11px] font-semibold cursor-pointer transition"
                      >
                        Từ chối
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Scrollable Groups List */}
            <div className="flex-1 overflow-y-auto px-2.5 pb-2 space-y-1">
              {loadingGroups ? (
                <div className="p-8 text-center">
                  <Loader2 className="w-6 h-6 text-brand animate-spin mx-auto" />
                </div>
              ) : filteredGroups.length === 0 ? (
                <div className="p-8 text-center text-xs text-ink-muted">
                  Bạn chưa tham gia nhóm nào. Bấm "Tạo nhóm" để bắt đầu!
                </div>
              ) : (
                filteredGroups.map((group) => {
                  const isActive = selectedGroup?.id === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => setSelectedGroup(group)}
                      className={`w-full text-left p-2.5 rounded-2xl transition flex items-center gap-3 cursor-pointer ${
                        isActive
                          ? 'bg-white shadow-xs'
                          : 'hover:bg-white/60'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div className="w-11 h-11 rounded-full bg-brand text-white font-bold flex items-center justify-center shadow-2xs">
                          <Users className="w-5 h-5" />
                        </div>
                        <span
                          className={`absolute bottom-0 right-0 w-3 h-3 rounded-full ring-2 ${
                            isActive ? 'bg-brand ring-white' : 'bg-emerald-500 ring-surface-soft'
                          }`}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-ink truncate">
                            {group.ten_nhom}
                          </h3>
                          <span className="text-[11px] font-medium text-brand shrink-0">
                            {group.thanh_viens?.length || 1} TV
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted truncate mt-0.5">
                          {group.tin_nhan_cuoi
                            ? `${group.tin_nhan_cuoi.nguoi_gui?.ho_ten || 'Ai đó'}: ${
                                group.tin_nhan_cuoi.noi_dung
                              }`
                            : 'Chưa có tin nhắn nào'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* AI Assistant Mini Suggestion Card in Sidebar Bottom (Stitch UI_24) */}
            <div className="p-2.5 shrink-0">
              <a
                href="/trips/ai-create"
                className="bg-surface-muted hover:bg-[#e0e5ff] transition rounded-2xl p-2.5 flex items-center gap-3 shadow-2xs"
              >
                <div className="w-8 h-8 rounded-full bg-accent text-accent-ink flex items-center justify-center shrink-0 font-bold text-sm">
                  ✦
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink truncate">TripMate AI Assistant</p>
                  <p className="text-[11px] text-ink-muted truncate">
                    Lên lịch trình nhanh cho cả nhóm
                  </p>
                </div>
              </a>
            </div>
          </aside>

          {/* CỘT PHẢI: KHUNG HỘI THOẠI REALTIME (bg-surface) */}
          <section className="md:col-span-8 flex flex-col h-full bg-surface overflow-hidden">
            {!selectedGroup ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-ink-muted">
                <MessageSquare className="w-12 h-12 text-slate-300 mb-3" />
                <p className="text-sm font-semibold text-ink-muted">
                  Chọn một nhóm ở danh sách bên trái để trò chuyện
                </p>
              </div>
            ) : (
              <>
                {/* Header Phòng Chat */}
                <div className="bg-white px-5 py-3.5 border-b border-slate-100 shadow-2xs flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <div className="w-10 h-10 rounded-full bg-brand text-white flex items-center justify-center shadow-2xs">
                        <Users className="w-5 h-5" />
                      </div>
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-brand ring-2 ring-white" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-ink truncate">
                          {selectedGroup.ten_nhom}
                        </h2>
                        <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-surface-muted text-brand text-[10px] font-semibold shrink-0">
                          Nhóm du lịch
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted truncate flex items-center gap-1.5 mt-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand shrink-0" />
                        <span className="truncate">
                          {(selectedGroup.thanh_viens || []).filter((tv) => tv.trang_thai !== 'cho_xac_nhan').length || 1} thành viên:{' '}
                          {(selectedGroup.thanh_viens || [])
                            .filter((tv) => tv.trang_thai !== 'cho_xac_nhan')
                            .map((tv) => tv.tai_khoan?.ho_ten)
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Header 4 Action Icons (Stitch UI_24) */}
                  <div ref={groupMenuRef} className="flex items-center gap-1 sm:gap-1.5 shrink-0 relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMsgSearch((prev) => !prev);
                        setMsgSearchTerm('');
                      }}
                      title="Tìm kiếm tin nhắn"
                      className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                        showMsgSearch ? 'bg-surface-tint text-brand' : 'text-ink-muted hover:bg-surface-soft hover:text-brand'
                      }`}
                    >
                      <Search className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenShareModal('trips')}
                      title="Chia sẻ lịch trình / địa điểm"
                      className="w-9 h-9 rounded-full text-ink-muted hover:bg-surface-soft hover:text-brand flex items-center justify-center transition cursor-pointer"
                    >
                      <Calendar className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowMediaModal(true)}
                      title="Kho ảnh đã gửi trong nhóm"
                      className="w-9 h-9 rounded-full text-ink-muted hover:bg-surface-soft hover:text-brand flex items-center justify-center transition cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenAddMember}
                      title="Mời thành viên"
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft hover:bg-surface-muted text-brand text-xs font-bold transition cursor-pointer ml-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Mời</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowGroupMenu((prev) => !prev)}
                      title="Tùy chọn nhóm"
                      className="w-9 h-9 rounded-full text-ink-muted hover:bg-surface-soft hover:text-ink flex items-center justify-center transition cursor-pointer"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {showGroupMenu && (
                      <div className="absolute right-0 top-11 w-52 bg-white rounded-2xl shadow-xl border border-slate-100 py-1.5 z-30">
                        <button
                          type="button"
                          onClick={() => {
                            setShowGroupMenu(false);
                            setShowMembersModal(true);
                          }}
                          className="w-full px-4 py-2 text-left text-xs font-semibold text-ink hover:bg-surface-soft flex items-center gap-2.5 cursor-pointer"
                        >
                          <Users className="w-4 h-4 text-brand" />
                          <span>Xem thành viên</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowGroupMenu(false);
                            handleOpenAddMember();
                          }}
                          className="w-full px-4 py-2 text-left text-xs font-semibold text-ink hover:bg-surface-soft flex items-center gap-2.5 cursor-pointer"
                        >
                          <UserPlus className="w-4 h-4 text-brand" />
                          <span>Mời thành viên</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowGroupMenu(false);
                            setRenameInput(selectedGroup.ten_nhom);
                            setShowRenameModal(true);
                          }}
                          className="w-full px-4 py-2 text-left text-xs font-semibold text-ink hover:bg-surface-soft flex items-center gap-2.5 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4 text-brand" />
                          <span>Đổi tên nhóm</span>
                        </button>
                        <div className="my-1 border-t border-slate-100" />
                        <button
                          type="button"
                          onClick={handleLeaveGroup}
                          className="w-full px-4 py-2 text-left text-xs font-semibold text-danger hover:bg-danger-soft/40 flex items-center gap-2.5 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Rời khỏi nhóm</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Pinned Group Itinerary Bar (Shared Group Trip) */}
                <div className="bg-surface-soft/80 border-b border-slate-200/60 px-5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Calendar className="w-4 h-4 text-brand shrink-0" />
                    {selectedGroup.lich_trinh ? (
                      <div className="flex items-center gap-2 min-w-0 text-xs">
                        <span className="font-semibold text-ink-muted shrink-0">Lịch trình nhóm:</span>
                        <span className="font-bold text-ink truncate">
                          {selectedGroup.lich_trinh.ten_lich_trinh}
                        </span>
                        {selectedGroup.lich_trinh.tinh_thanh?.ten_tinh_thanh && (
                          <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-white text-brand text-[10px] font-semibold shrink-0">
                            {selectedGroup.lich_trinh.tinh_thanh.ten_tinh_thanh}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-ink-muted">
                        Chưa gắn lịch trình chính để cả nhóm cùng xem &amp; chỉnh sửa
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {selectedGroup.lich_trinh ? (
                      <>
                        <Link
                          to={`/my-trips/${selectedGroup.lich_trinh.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-brand hover:bg-brand-hover text-white text-[11px] font-bold transition"
                        >
                          <span>Xem &amp; Sửa chung</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleOpenShareModal('trips', 'group_pin')}
                          className="px-2.5 py-1 rounded-full bg-white hover:bg-surface-muted text-ink-muted text-[11px] font-semibold transition cursor-pointer"
                        >
                          Đổi
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenShareModal('trips', 'group_pin')}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-surface-tint hover:bg-surface-muted text-brand text-[11px] font-bold transition cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Gắn lịch trình nhóm</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Message Search Bar (Messenger-style: highlight & jump without hiding) */}
                {showMsgSearch && (() => {
                  const q = msgSearchTerm.trim().toLowerCase();
                  const matchedIds = q
                    ? messages
                        .filter(
                          (m) =>
                            m.noi_dung?.toLowerCase().includes(q) ||
                            m.tep_dinh_kem?.ten?.toLowerCase().includes(q)
                        )
                        .map((m) => m.id)
                    : [];
                  const jumpToMatch = (nextIdx) => {
                    if (matchedIds.length === 0) return;
                    const wrapped = (nextIdx + matchedIds.length) % matchedIds.length;
                    setSearchMatchIndex(wrapped);
                    const targetEl = messageRefs.current[matchedIds[wrapped]];
                    targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  };
                  return (
                    <div className="bg-surface-soft px-5 py-2.5 border-b border-slate-200/60 flex items-center gap-2 shrink-0">
                      <Search className="w-4 h-4 text-brand shrink-0" />
                      <input
                        type="text"
                        value={msgSearchTerm}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMsgSearchTerm(val);
                          setSearchMatchIndex(0);
                          const lq = val.trim().toLowerCase();
                          if (lq) {
                            const first = messages.find(
                              (m) =>
                                m.noi_dung?.toLowerCase().includes(lq) ||
                                m.tep_dinh_kem?.ten?.toLowerCase().includes(lq)
                            );
                            if (first) {
                              setTimeout(() => {
                                messageRefs.current[first.id]?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'center',
                                });
                              }, 50);
                            }
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && matchedIds.length > 0) {
                            e.preventDefault();
                            jumpToMatch(searchMatchIndex + 1);
                          }
                        }}
                        placeholder="Tìm nội dung tin nhắn trong cuộc trò chuyện..."
                        autoFocus
                        className="flex-1 bg-transparent text-xs sm:text-sm text-ink placeholder:text-slate-400 focus:outline-none"
                      />
                      {q && (
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[11px] font-semibold text-brand mr-1">
                            {matchedIds.length > 0
                              ? `${Math.min(searchMatchIndex + 1, matchedIds.length)}/${matchedIds.length}`
                              : '0 kết quả'}
                          </span>
                          <button
                            type="button"
                            disabled={matchedIds.length === 0}
                            onClick={() => jumpToMatch(searchMatchIndex - 1)}
                            title="Kết quả trước"
                            className="p-1 rounded-full hover:bg-white text-ink-muted hover:text-brand disabled:opacity-40 cursor-pointer"
                          >
                            <ChevronUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={matchedIds.length === 0}
                            onClick={() => jumpToMatch(searchMatchIndex + 1)}
                            title="Kết quả tiếp theo"
                            className="p-1 rounded-full hover:bg-white text-ink-muted hover:text-brand disabled:opacity-40 cursor-pointer"
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowMsgSearch(false);
                          setMsgSearchTerm('');
                          setSearchMatchIndex(0);
                        }}
                        className="p-1 text-ink-muted hover:text-ink cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })()}

                {errorMsg && (
                  <div className="mx-5 mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setErrorMsg('')}
                      className="p-1 rounded-full hover:bg-red-100 text-red-600 shrink-0 cursor-pointer"
                      aria-label="Đóng thông báo lỗi"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Khung tin nhắn */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-surface">
                  <div className="flex justify-center">
                    <span className="px-4 py-1 rounded-full bg-surface-muted text-ink-muted text-[11px] font-semibold shadow-2xs">
                      Hội thoại trực tuyến • UTC+7
                    </span>
                  </div>

                  {loadingMessages ? (
                    <div className="py-16 text-center">
                      <Loader2 className="w-7 h-7 text-brand animate-spin mx-auto" />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="py-16 text-center text-xs text-ink-muted">
                      Hãy gửi lời chào đầu tiên tới các thành viên trong nhóm!
                    </div>
                  ) : (
                    (() => {
                      const q = msgSearchTerm.trim().toLowerCase();
                      const matchedIds = q
                        ? messages
                            .filter(
                              (m) =>
                                m.noi_dung?.toLowerCase().includes(q) ||
                                m.tep_dinh_kem?.ten?.toLowerCase().includes(q)
                            )
                            .map((m) => m.id)
                        : [];
                      const focusedId = matchedIds[searchMatchIndex] || null;

                      const renderHighlighted = (text) => {
                        if (!q || !text) return text;
                        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
                        return parts.map((part, i) =>
                          part.toLowerCase() === q ? (
                            <mark key={i} className="bg-accent-soft text-ink font-extrabold px-0.5 rounded">
                              {part}
                            </mark>
                          ) : (
                            part
                          )
                        );
                      };

                      return messages.map((msg) => {
                        const isMine = msg.nguoi_gui?.id?.toString() === user?.id?.toString();
                        const msgType = msg.loai_tin_nhan || 'van_ban';
                        const att = msg.tep_dinh_kem;
                        const isFocused = focusedId === msg.id;
                        return (
                          <div
                            key={msg.id}
                            ref={(el) => {
                              if (el) messageRefs.current[msg.id] = el;
                            }}
                            className={`flex items-end gap-2.5 ${
                              isMine ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            {!isMine && (
                              <img
                                src={
                                  msg.nguoi_gui?.anh_dai_dien ||
                                  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100'
                                }
                                alt={msg.nguoi_gui?.ho_ten || 'User'}
                                className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 shadow-2xs"
                              />
                            )}

                            <div className={`max-w-[75%] ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                              {!isMine && (
                                <p className="text-[11px] font-semibold text-ink-muted mb-1 pl-1">
                                  {msg.nguoi_gui?.ho_ten || 'Thành viên'}
                                </p>
                              )}
                              <div
                                className={`rounded-2xl px-4 py-2.5 shadow-2xs transition ${
                                  isMine
                                    ? 'bg-brand text-white rounded-tr-xs'
                                    : 'bg-white text-ink rounded-tl-xs'
                                } ${isFocused ? 'ring-2 ring-accent ring-offset-2' : ''}`}
                              >
                                {msgType === 'hinh_anh' && att?.url ? (
                                  <a href={att.url} target="_blank" rel="noreferrer" className="block mb-1.5">
                                    <img
                                      src={att.url}
                                      alt="Ảnh chia sẻ"
                                      className="max-w-[240px] max-h-56 rounded-xl object-cover"
                                    />
                                  </a>
                                ) : (msgType === 'lich_trinh' || msgType === 'dia_diem' || msgType === 'cam_nang') && att?.id ? (
                                  <div>
                                    <Link
                                      to={
                                        msgType === 'lich_trinh'
                                          ? `/my-trips/${att.id}`
                                          : msgType === 'cam_nang'
                                            ? `/guides?id=${att.id}`
                                            : `/destinations/${att.id}`
                                      }
                                      className={`block p-2.5 rounded-xl mb-1.5 border transition ${
                                        isMine
                                          ? 'bg-white/15 border-white/25 text-white hover:bg-white/20'
                                          : 'bg-surface-soft border-slate-200/70 text-ink hover:bg-surface-muted'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2.5">
                                        {att.anh_dai_dien ? (
                                          <img src={att.anh_dai_dien} alt={att.ten} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                                        ) : (
                                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${isMine ? 'bg-white/20' : 'bg-surface-tint text-brand'}`}>
                                            {msgType === 'lich_trinh' ? (
                                              <Calendar className="w-4 h-4" />
                                            ) : msgType === 'cam_nang' ? (
                                              <BookOpen className="w-4 h-4" />
                                            ) : (
                                              <MapPin className="w-4 h-4" />
                                            )}
                                          </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-bold truncate">{renderHighlighted(att.ten)}</p>
                                          <p className={`text-[10px] truncate ${isMine ? 'text-white/80' : 'text-ink-muted'}`}>
                                            {att.subtitle}
                                          </p>
                                        </div>
                                        <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                      </div>
                                    </Link>
                                    {msgType === 'cam_nang' && msg.noi_dung && (
                                      <p className="text-xs sm:text-sm leading-relaxed break-words">
                                        {renderHighlighted(msg.noi_dung)}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <p className="text-xs sm:text-sm leading-relaxed break-words">
                                    {renderHighlighted(msg.noi_dung)}
                                  </p>
                                )}
                                <p
                                  className={`text-[10px] mt-1 text-right ${
                                    isMine ? 'text-white/80' : 'text-ink-muted'
                                  }`}
                                >
                                  {new Date(msg.created_at).toLocaleTimeString('vi-VN', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      });
                    })()
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Composer Bar at Bottom (Stitch UI_24) */}
                <div ref={emojiPickerRef} className="bg-white p-3.5 border-t border-slate-100 space-y-2 shrink-0 relative">
                  {showEmojiPicker && (
                    <div className="absolute bottom-20 right-5 bg-white rounded-2xl shadow-xl border border-slate-100 p-2.5 flex flex-wrap gap-1.5 max-w-[260px] z-30">
                      {['😀', '😂', '😍', '🥰', '😎', '👍', '❤️', '🎉', '🔥', '✨', '🏖️', '⛰️', '🍜', '📸', '🚗'].map(
                        (em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              setMessageInput((prev) => prev + em);
                              setShowEmojiPicker(false);
                            }}
                            className="w-8 h-8 rounded-lg hover:bg-surface-soft text-lg flex items-center justify-center cursor-pointer transition"
                          >
                            {em}
                          </button>
                        )
                      )}
                    </div>
                  )}

                  <form
                    onSubmit={handleSendMessage}
                    className="bg-surface rounded-full px-3 sm:px-4 py-1.5 flex items-center gap-1.5 sm:gap-2 border border-slate-200/70 shadow-2xs"
                  >
                    <input
                      type="file"
                      ref={chatImageInputRef}
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleUploadChatImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => chatImageInputRef.current?.click()}
                      title="Gửi hình ảnh (tối đa 5MB)"
                      className="w-8 h-8 rounded-full text-ink-muted hover:text-brand hover:bg-surface-soft flex items-center justify-center transition shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {uploadingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenShareModal('destinations')}
                      title="Chia sẻ địa điểm hoặc lịch trình"
                      className="w-8 h-8 rounded-full text-ink-muted hover:text-brand hover:bg-surface-soft flex items-center justify-center transition shrink-0 cursor-pointer"
                    >
                      <MapPin className="w-4 h-4" />
                    </button>

                    <input
                      type="text"
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      placeholder="Nhập tin nhắn cho nhóm..."
                      className="flex-1 py-1.5 text-sm bg-transparent text-ink placeholder:text-slate-400 focus:outline-none min-w-0"
                    />

                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker((prev) => !prev)}
                      title="Chèn biểu tượng cảm xúc"
                      className="w-8 h-8 rounded-full text-ink-muted hover:text-brand hover:bg-surface-soft flex items-center justify-center transition shrink-0 cursor-pointer"
                    >
                      <Smile className="w-4 h-4" />
                    </button>

                    <button
                      type="submit"
                      disabled={!messageInput.trim()}
                      aria-label="Gửi tin nhắn"
                      className="w-9 h-9 rounded-full bg-brand hover:bg-brand-hover text-white disabled:opacity-50 transition flex items-center justify-center shrink-0 cursor-pointer shadow-xs"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                  <div className="flex items-center justify-between px-2 text-[11px] text-ink-muted">
                    <Link to="/my-trips" className="hover:text-brand transition font-medium">
                      Xem lịch trình của tôi →
                    </Link>
                    <span className="hidden sm:inline">Nhấn Enter để gửi tin nhắn nhanh</span>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>

        {/* ======================================================== */}
        {/* MODAL TẠO NHÓM MỚI */}
        {/* ======================================================== */}
        {showCreateGroupModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-lg font-bold text-ink">Tạo nhóm trò chuyện mới</h3>
                <button
                  type="button"
                  onClick={() => setShowCreateGroupModal(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:bg-surface-soft cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateGroup} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-ink-muted mb-1.5">
                    Tên nhóm du lịch <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="Nhập tên nhóm chat"
                    className="w-full px-4 py-2.5 bg-surface-soft rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateGroupModal(false)}
                    className="flex-1 py-2.5 rounded-full bg-surface-soft text-ink text-xs sm:text-sm font-bold hover:bg-slate-200/70 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={creatingGroup}
                    className="flex-1 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {creatingGroup ? 'Đang tạo...' : 'Tạo nhóm ngay'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* MODAL THÊM THÀNH VIÊN VÀO NHÓM */}
        {/* ======================================================== */}
        {showAddMemberModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-lg font-bold text-ink">Thêm thành viên vào nhóm</h3>
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:bg-surface-soft cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                {memberModalMsg && (
                  <div className="p-3 rounded-xl bg-surface-soft text-brand text-xs font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{memberModalMsg}</span>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (memberIdentifier.trim()) {
                      handleAddMember({ identifier: memberIdentifier.trim() });
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={memberIdentifier}
                    onChange={(e) => setMemberIdentifier(e.target.value)}
                    placeholder="Tên đăng nhập hoặc email"
                    className="flex-1 px-4 py-2 text-xs sm:text-sm bg-surface-soft rounded-full focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                  <button
                    type="submit"
                    disabled={addingMember || !memberIdentifier.trim()}
                    className="px-4 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    Thêm
                  </button>
                </form>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-brand" />
                    Sao chép link mời tham gia nhóm
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={getGroupInviteLink()}
                      onClick={(e) => e.target.select()}
                      className="flex-1 px-3.5 py-2 text-xs bg-surface-soft text-slate-600 rounded-full border border-slate-200 focus:outline-none truncate"
                    />
                    <button
                      type="button"
                      onClick={handleCopyInviteLink}
                      className="px-3.5 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      {copiedInviteLink ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Đã sao chép
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Sao chép
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5 mb-2.5">
                    <QrCode className="w-3.5 h-3.5 text-brand" />
                    Chia sẻ qua mã QR
                  </p>
                  <div className="p-4 rounded-2xl bg-surface-soft border border-slate-100 flex flex-col items-center text-center gap-2.5">
                    <div className="p-2.5 bg-white rounded-2xl shadow-sm border border-slate-100">
                      <QRCodeSVG
                        value={getGroupInviteLink()}
                        size={148}
                        level="M"
                        includeMargin={false}
                      />
                    </div>
                    <p className="text-xs text-slate-500 max-w-xs">
                      Quét mã QR bằng điện thoại hoặc chia sẻ liên kết trên để bạn bè tham gia nhóm{' '}
                      <span className="font-semibold text-ink">{selectedGroup?.ten_nhom}</span>.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL XEM THÀNH VIÊN NHÓM */}
        {showMembersModal && selectedGroup && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-lg font-bold text-ink">Thành viên nhóm ({selectedGroup.thanh_viens?.length || 0})</h3>
                <button type="button" onClick={() => setShowMembersModal(false)} className="p-1.5 rounded-full text-slate-400 hover:bg-surface-soft cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {(selectedGroup.thanh_viens || []).map((tv) => (
                  <div key={tv.tai_khoan_id} className="p-2.5 rounded-2xl bg-surface-soft flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink truncate">{tv.tai_khoan?.ho_ten || 'Thành viên'}</p>
                      <p className="text-[11px] text-ink-muted truncate">@{tv.tai_khoan?.ten_dang_nhap}</p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      tv.trang_thai === 'cho_xac_nhan'
                        ? 'bg-accent-soft text-accent-ink'
                        : 'bg-surface-tint text-brand'
                    }`}>
                      {tv.trang_thai === 'cho_xac_nhan' ? 'Chờ xác nhận' : 'Đã tham gia'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MODAL ĐỔI TÊN NHÓM */}
        {showRenameModal && selectedGroup && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-lg font-bold text-ink">Đổi tên nhóm</h3>
                <button type="button" onClick={() => setShowRenameModal(false)} className="p-1.5 rounded-full text-slate-400 hover:bg-surface-soft cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleRenameGroup} className="space-y-4">
                <input
                  type="text"
                  required
                  value={renameInput}
                  onChange={(e) => setRenameInput(e.target.value)}
                  placeholder="Nhập tên nhóm mới"
                  className="w-full px-4 py-2.5 bg-surface-soft rounded-xl text-sm text-ink focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowRenameModal(false)} className="px-4 py-2 rounded-full bg-surface-soft text-xs font-semibold text-ink-muted cursor-pointer">Hủy</button>
                  <button type="submit" className="px-5 py-2 rounded-full bg-brand text-white text-xs font-bold cursor-pointer">Lưu tên mới</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL KHO ẢNH TRONG NHÓM */}
        {showMediaModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-lg font-bold text-ink">Kho ảnh đã gửi trong nhóm</h3>
                <button type="button" onClick={() => setShowMediaModal(false)} className="p-1.5 rounded-full text-slate-400 hover:bg-surface-soft cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              {(() => {
                const imgs = messages.filter((m) => m.loai_tin_nhan === 'hinh_anh' && m.tep_dinh_kem?.url);
                return imgs.length === 0 ? (
                  <p className="py-10 text-center text-xs text-ink-muted">Chưa có hình ảnh nào được gửi trong nhóm này.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5 max-h-80 overflow-y-auto">
                    {imgs.map((m) => (
                      <a key={m.id} href={m.tep_dinh_kem.url} target="_blank" rel="noreferrer" className="aspect-square rounded-xl overflow-hidden border border-slate-100 hover:ring-2 hover:ring-brand transition">
                        <img src={m.tep_dinh_kem.url} alt="Ảnh nhóm" className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* MODAL CHIA SẺ LỊCH TRÌNH / ĐỊA ĐIỂM VÀO CHAT */}
        {showShareModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-lg font-bold text-ink">
                  {shareMode === 'group_pin' ? 'Chọn lịch trình chính cho nhóm' : 'Chia sẻ vào cuộc trò chuyện'}
                </h3>
                <button type="button" onClick={() => setShowShareModal(false)} className="p-1.5 rounded-full text-slate-400 hover:bg-surface-soft cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {shareMode !== 'group_pin' && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShareTab('trips')}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                      shareTab === 'trips' ? 'bg-brand text-white' : 'bg-surface-soft text-ink-muted'
                    }`}
                  >
                    Lịch trình của tôi ({shareTrips.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareTab('destinations')}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                      shareTab === 'destinations' ? 'bg-brand text-white' : 'bg-surface-soft text-ink-muted'
                    }`}
                  >
                    Địa điểm du lịch ({shareDestinations.length})
                  </button>
                </div>
              )}

              {loadingShareData ? (
                <div className="py-10 text-center">
                  <Loader2 className="w-6 h-6 text-brand animate-spin mx-auto" />
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2">
                  {shareTab === 'trips' ? (
                    shareTrips.length === 0 ? (
                      <p className="py-8 text-center text-xs text-ink-muted">Bạn chưa có lịch trình nào để chia sẻ.</p>
                    ) : (
                      shareTrips.map((t) => {
                        const isPinMode = shareMode === 'group_pin';
                        const isPinned = isPinMode && selectedGroup?.lich_trinh?.id?.toString() === t.id?.toString();
                        const alreadyShared = !isPinMode && messages.some(
                          (m) => m.loai_tin_nhan === 'lich_trinh' && m.tep_dinh_kem?.id?.toString() === t.id?.toString()
                        );
                        const isSending = sendingShareId === (isPinMode ? `pin_${t.id}` : `lich_trinh_${t.id}`);
                        const disabled = isPinned || alreadyShared || Boolean(sendingShareId);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            disabled={disabled}
                            onClick={() => (isPinMode ? handlePinGroupItinerary(t) : handleSendShareCard('lich_trinh', t))}
                            className={`w-full p-3 rounded-2xl flex items-center justify-between gap-3 text-left transition ${
                              disabled
                                ? 'bg-surface-soft/60 opacity-75 cursor-not-allowed'
                                : 'bg-surface-soft hover:bg-surface-muted cursor-pointer'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-ink truncate">{t.ten_lich_trinh}</p>
                              <p className="text-[11px] text-ink-muted truncate">{t.tinh_thanh?.ten_tinh_thanh || 'Việt Nam'}</p>
                            </div>
                            <span
                              className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                                isPinned || alreadyShared
                                  ? 'bg-surface-tint text-brand'
                                  : 'bg-brand text-white'
                              }`}
                            >
                              {isSending ? 'Đang xử lý...' : isPinned ? '✓ Đang gắn' : alreadyShared ? '✓ Đã gửi' : isPinMode ? 'Gắn vào nhóm' : 'Gửi'}
                            </span>
                          </button>
                        );
                      })
                    )
                  ) : (
                    shareDestinations.map((d) => {
                      const alreadyShared = messages.some(
                        (m) => m.loai_tin_nhan === 'dia_diem' && m.tep_dinh_kem?.id?.toString() === d.id?.toString()
                      );
                      const isSending = sendingShareId === `dia_diem_${d.id}`;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={alreadyShared || Boolean(sendingShareId)}
                          onClick={() => handleSendShareCard('dia_diem', d)}
                          className={`w-full p-3 rounded-2xl flex items-center justify-between gap-3 text-left transition ${
                            alreadyShared
                              ? 'bg-surface-soft/60 opacity-75 cursor-not-allowed'
                              : 'bg-surface-soft hover:bg-surface-muted cursor-pointer'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-ink truncate">{d.ten_dia_diem}</p>
                            <p className="text-[11px] text-ink-muted truncate">{d.tinh_thanh?.ten_tinh_thanh || d.dia_chi}</p>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                              alreadyShared
                                ? 'bg-surface-tint text-brand'
                                : 'bg-brand text-white'
                            }`}
                          >
                            {isSending ? 'Đang gửi...' : alreadyShared ? '✓ Đã gửi' : 'Gửi'}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        <ConfirmModal
          isOpen={showLeaveGroupConfirm}
          title="Rời khỏi nhóm trò chuyện"
          message={`Bạn có chắc muốn rời khỏi nhóm "${selectedGroup?.ten_nhom || ''}"?`}
          confirmLabel="Rời nhóm"
          loading={leavingGroup}
          onClose={() => setShowLeaveGroupConfirm(false)}
          onConfirm={handleConfirmLeaveGroup}
        />
      </div>
    </div>
  );
}
