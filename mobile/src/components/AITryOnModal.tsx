import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  StatusBar,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  ImagePickerResponse,
  CameraOptions,
  ImageLibraryOptions,
} from 'react-native-image-picker';
import {
  AITryOnResultRecord,
  HairStyleItem,
  SelectedPortraitFile,
  UploadedPortraitInfo,
} from '../types/hairstyle';
import {
  AITryOnErrorCode,
  AITryOnServiceError,
  deleteAITryOnResultApi,
  deleteUploadedPortraitApi,
  executeAITryOnApi,
  fetchAITryOnHistoryApi,
  fetchHairStylesApi,
  saveAITryOnResultApi,
  uploadPortraitApi,
  validatePortraitBeforeUpload,
} from '../services/aiTryOnApi';
import { MOCK_HAIRSTYLES } from '../services/mockHairstyles';
import {
  getCustomizationOptionsForHairStyle,
  HAIR_COLOR_SWATCHES,
} from '../constants/hairStyleOptions';
import { HairstyleAvatar } from './HairstyleAvatar';
import { AppIcon } from './AppIcon';
import { useToast } from './Toast';
import { useDialog } from './CustomDialog';

interface AITryOnModalProps {
  visible: boolean;
  hairStyle: HairStyleItem | null;
  initialViewMode?: 'try_on' | 'saved_results';
  isLoggedIn?: boolean;
  /** Chế độ tư vấn tại quán (Nhân viên / Admin): ẩn nút Lưu / Đã lưu, đổi nút Đặt lịch thành Chọn dịch vụ */
  consultationMode?: boolean;
  onClose: () => void;
  onBookNow: (hairStyle: HairStyleItem, suggestedServiceName?: string) => void;
  onSelectConsultationResult?: (
    hairStyle: HairStyleItem,
    customOptions: Record<string, string>,
    result: AITryOnResultRecord | null,
  ) => void;
  onResultSaved?: (record: AITryOnResultRecord) => void;
  onRequireLogin?: (featureName: string) => void;
}

type TryOnStep = 1 | 2 | 3;
type ModalScreenMode = 'wizard' | 'saved_list';
type CompareMode = 'vertical' | 'side_by_side';

const PICKER_OPTIONS: CameraOptions & ImageLibraryOptions = {
  mediaType: 'photo',
  includeBase64: true,
  maxWidth: 768,
  maxHeight: 768,
  quality: 0.7,
  cameraType: 'front',
  selectionLimit: 1,
  saveToPhotos: false,
};

const VALID_JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

const VALID_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const DEMO_PORTRAIT_PRESETS: Array<{
  id: string;
  label: string;
  subLabel: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png';
  fileSize: number;
  base64: string;
  avatarPreview: 'bui_cao' | 'layer_nu' | 'undercut';
}> = [
  {
    id: 'demo_female_1',
    label: 'Ảnh mẫu Nữ — Khuôn mặt trái xoan',
    subLabel: 'JPG · 1.4 MB · Chính diện đủ sáng',
    fileName: 'chan_dung_mau_nu_01.jpg',
    mimeType: 'image/jpeg',
    fileSize: 1420800, 
    base64: VALID_JPEG_BASE64,
    avatarPreview: 'bui_cao',
  },
  {
    id: 'demo_female_2',
    label: 'Ảnh mẫu Nữ — Khuôn mặt tròn',
    subLabel: 'PNG · 2.1 MB · Nền đơn giản',
    fileName: 'chan_dung_mau_nu_02.png',
    mimeType: 'image/png',
    fileSize: 2150400,
    base64: VALID_PNG_BASE64,
    avatarPreview: 'layer_nu',
  },
  {
    id: 'demo_male_1',
    label: 'Ảnh mẫu Nam — Khuôn mặt góc cạnh',
    subLabel: 'JPG · 1.8 MB · Chính diện rõ mặt',
    fileName: 'chan_dung_mau_nam_01.jpg',
    mimeType: 'image/jpeg',
    fileSize: 1843200,
    base64: VALID_JPEG_BASE64,
    avatarPreview: 'undercut',
  },
];

function formatDateShort(dateInput?: string): string {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AITryOnModal: React.FC<AITryOnModalProps> = ({
  visible,
  hairStyle,
  initialViewMode = 'try_on',
  isLoggedIn = true,
  consultationMode = false,
  onClose,
  onBookNow,
  onSelectConsultationResult,
  onResultSaved,
  onRequireLogin,
}) => {
  const toast = useToast();
  const dialog = useDialog();

  const [screenMode, setScreenMode] = useState<ModalScreenMode>('wizard');
  const [step, setStep] = useState<TryOnStep>(1);
  const [compareMode, setCompareMode] = useState<CompareMode>('vertical');

  // Bước 1: Ảnh cá nhân & Đồng ý quyền riêng tư
  const [selectedFile, setSelectedFile] =
    useState<SelectedPortraitFile | null>(null);
  const [isUsingDemoPreset, setIsUsingDemoPreset] = useState<boolean>(false);
  const [selectedPresetAvatar, setSelectedPresetAvatar] = useState<
    'bui_cao' | 'layer_nu' | 'undercut'
  >('bui_cao');
  const [uploadedInfo, setUploadedInfo] =
    useState<UploadedPortraitInfo | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadError,setUploadError] = useState<string | null>(null);
  const uploadPromiseRef = useRef<Promise<UploadedPortraitInfo | null> | null>(
    null,
  );
  const uploadSeqRef = useRef<number>(0);
  const [consentGiven, setConsentGiven] = useState<boolean>(false);
  const [showPickerSheet, setShowPickerSheet] = useState<boolean>(false);

  // Bước 2: Danh sách kiểu tóc từ API Backend & Kiểu tóc được chọn
  const [hairStylesList, setHairStylesList] = useState<HairStyleItem[]>([]);
  const [loadingHairStyles, setLoadingHairStyles] = useState<boolean>(false);
  const [chosenHairStyle, setChosenHairStyle] =
    useState<HairStyleItem | null>(hairStyle);

  // Bước 3: Trạng thái xử lý AI & Kết quả
  const [isProcessingAI, setIsProcessingAI] = useState<boolean>(false);
  const [tryOnResult, setTryOnResult] =
    useState<AITryOnResultRecord | null>(null);
  const [aiErrorBanner, setAiErrorBanner] = useState<{
    code: AITryOnErrorCode;
    title: string;
    message: string;
  } | null>(null);
  const [isSavingResult, setIsSavingResult] = useState<boolean>(false);
  const [originalImgLoadErr, setOriginalImgLoadErr] = useState<boolean>(false);
  const [resultImgLoadErr, setResultImgLoadErr] = useState<boolean>(false);
  const [resultImgRetryKey, setResultImgRetryKey] = useState<number>(0);
  const [customOptions, setCustomOptions] = useState<Record<string, string>>({});

  useEffect(() => {
    setCustomOptions({});
  }, [chosenHairStyle?.id]);

  const handleToggleCustomOption = (groupKey: string, value: string) => {
    setCustomOptions((prev) => {
      if (prev[groupKey] === value) {
        const next = { ...prev };
        delete next[groupKey];
        return next;
      }
      return { ...prev, [groupKey]: value };
    });
  };
  const [zoomedImage, setZoomedImage] = useState<{
    uri: string;
    label: string;
  } | null>(null);

  // Danh sách kết quả đã lưu / lịch sử
  const [savedHistory, setSavedHistory] = useState<AITryOnResultRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadHairStyles = useCallback(async () => {
    setLoadingHairStyles(true);
    try {
      const list = await fetchHairStylesApi();
      if (list.length > 0) {
        setHairStylesList(list);
      }
    } finally {
      setLoadingHairStyles(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    setHistoryError(null);
    try {
      const items = await fetchAITryOnHistoryApi(true);
      setSavedHistory(items);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể tải danh sách kết quả thử tóc.';
      setHistoryError(msg);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      loadHairStyles();
      if (hairStyle) {
        setChosenHairStyle(hairStyle);
      }
      if (initialViewMode === 'saved_results') {
        setScreenMode('saved_list');
        loadHistory();
      } else {
        setScreenMode('wizard');
      }
    }
  }, [visible, hairStyle, initialViewMode, loadHairStyles, loadHistory]);

  // Xử lý kiểm tra định dạng/dung lượng và upload ảnh lên Backend
  const handlePickOrCaptureImage = async (
    fileCandidate: SelectedPortraitFile,
    demoOptions?: {
      isDemo: boolean;
      avatarPreview?: 'bui_cao' | 'layer_nu' | 'undercut';
    },
  ) => {
    setShowPickerSheet(false);
    setUploadError(null);
    setAiErrorBanner(null);

    const validation = validatePortraitBeforeUpload(fileCandidate);
    if (!validation.valid) {
      const errMsg = validation.error || 'Tệp ảnh không hợp lệ.';
      setUploadError(errMsg);
      toast.error(errMsg, 'Ảnh không hợp lệ');
      return;
    }

    if (uploadedInfo?.imageKey) {
      const oldKey = uploadedInfo.imageKey;
      setUploadedInfo(null);
      deleteUploadedPortraitApi(oldKey).catch(() => {});
    }

    setIsUsingDemoPreset(Boolean(demoOptions?.isDemo));
    if (demoOptions?.avatarPreview) {
      setSelectedPresetAvatar(demoOptions.avatarPreview);
    }
    setSelectedFile(fileCandidate);
    setIsUploading(true);

    const seq = ++uploadSeqRef.current;
    const promise = uploadPortraitApi(fileCandidate)
      .then((uploaded) => {
        if (uploadSeqRef.current !== seq) {
          deleteUploadedPortraitApi(uploaded.imageKey).catch(() => {});
          return null;
        }
        setUploadedInfo(uploaded);
        return uploaded;
      })
      .catch((err: unknown) => {
        if (uploadSeqRef.current !== seq) return null;
        // Nếu đã có base64 dự phòng thì vẫn cho phép đi tiếp bước 2 mà không chặn người dùng
        if (!fileCandidate.base64) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Không thể tải ảnh lên lúc này. Bạn vui lòng thử lại nhé.';
          setUploadError(msg);
          toast.error(msg, 'Không thể tải ảnh');
        }
        return null;
      })
      .finally(() => {
        if (uploadSeqRef.current === seq) {
          setIsUploading(false);
        }
      });

    uploadPromiseRef.current = promise;
  };

  // Xử lý kết quả trả về từ react-native-image-picker (Camera hoặc Gallery)
  const processImagePickerResult = async (
    response: ImagePickerResponse,
    source: 'library' | 'camera',
  ) => {
    if (response.didCancel) {
      return;
    }

    if (response.errorCode) {
      let errMsg = response.errorMessage || 'Không thể mở trình chọn ảnh.';
      if (response.errorCode === 'camera_unavailable') {
        errMsg =
          'Thiết bị hiện chưa hỗ trợ chụp ảnh. Bạn hãy chọn ảnh từ Thư viện hoặc dùng ảnh mẫu nhé.';
      } else if (response.errorCode === 'permission') {
        errMsg =
          'Vui lòng cho phép ứng dụng truy cập Camera hoặc Thư viện ảnh để tiếp tục.';
      }
      setUploadError(errMsg);
      toast.error(errMsg, 'Không thể truy cập ảnh');
      return;
    }

    const asset = response.assets?.[0];
    if (!asset || !asset.uri) {
      setUploadError('Chưa đọc được ảnh bạn vừa chọn. Vui lòng thử chọn lại.');
      return;
    }

    const rawMime = (asset.type || 'image/jpeg').toLowerCase();
    const normalizedMime =
      rawMime === 'image/png'
        ? 'image/png'
        : rawMime === 'image/jpg' || rawMime === 'image/jpeg'
        ? 'image/jpeg'
        : (rawMime as 'image/jpeg');

    const defaultExt = normalizedMime === 'image/png' ? 'png' : 'jpg';
    const fileName =
      asset.fileName || `portrait_${Date.now()}.${defaultExt}`;

    const estimatedSize =
      asset.fileSize ||
      (asset.base64 ? Math.floor((asset.base64.length * 3) / 4) : 0);

    const imageUri = asset.uri;

    await handlePickOrCaptureImage(
      {
        uri: imageUri,
        fileName,
        mimeType: normalizedMime,
        fileSize: estimatedSize,
        base64: asset.base64,
        source,
      },
      { isDemo: false },
    );
  };

  // Mở Thư viện ảnh thực tế của máy (Gallery)
  const handleOpenDeviceGallery = async () => {
    setShowPickerSheet(false);
    setUploadError(null);
    try {
      const result = await launchImageLibrary(PICKER_OPTIONS);
      await processImagePickerResult(result, 'library');
    } catch {
      setShowPickerSheet(true);
    }
  };

  // Mở Camera thực tế của máy để chụp ảnh chân dung
  const handleOpenDeviceCamera = async () => {
    setShowPickerSheet(false);
    setUploadError(null);
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Cấp quyền sử dụng Camera',
            message:
              'Ứng dụng Salon cần quyền truy cập Camera để bạn chụp ảnh chân dung thử kiểu tóc bằng AI.',
            buttonPositive: 'Đồng ý',
            buttonNegative: 'Hủy',
          },
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          setShowPickerSheet(true);
          return;
        }
      }

      const result = await launchCamera(PICKER_OPTIONS);
      await processImagePickerResult(result, 'camera');
    } catch {
      setShowPickerSheet(true);
    }
  };

  // Xóa ảnh đã chọn trước khi gửi AI
  const handleRemoveSelectedImage = async () => {
    if (isProcessingAI) return;
    uploadSeqRef.current += 1;
    uploadPromiseRef.current = null;
    setIsUploading(false);
    if (uploadedInfo?.imageKey) {
      deleteUploadedPortraitApi(uploadedInfo.imageKey).catch(() => {});
    }
    setSelectedFile(null);
    setIsUsingDemoPreset(false);
    setUploadedInfo(null);
    setUploadError(null);
    setTryOnResult(null);
    setAiErrorBanner(null);
    setStep(1);
    toast.info('Đã xóa ảnh chân dung đã chọn.', 'Đã xóa ảnh');
  };

  // Chuyển từ Bước 1 sang Bước 2
  const handleProceedToStep2 = () => {
    if (!selectedFile) {
      setUploadError('Vui lòng chọn ảnh từ thư viện, chụp ảnh hoặc chọn ảnh mẫu.');
      return;
    }
    if (!consentGiven) {
      setUploadError(
        'Vui lòng tích chọn đồng ý sử dụng ảnh cá nhân để xử lý bằng AI.',
      );
      return;
    }
    setUploadError(null);
    if (!chosenHairStyle && hairStylesList.length > 0) {
      setChosenHairStyle(hairStylesList[0]);
    }
    setStep(2);
  };

  // Gửi yêu cầu tới Backend & Dịch vụ AI để tạo ảnh mô phỏng (Bước 2 -> Bước 3)
  const handleRunAITryOn = async () => {
    if (!selectedFile) {
      toast.warning('Vui lòng tải ảnh chân dung lên trước.', 'Thiếu ảnh');
      setStep(1);
      return;
    }
    if (!consentGiven) {
      toast.warning(
        'Vui lòng đồng ý cho phép xử lý ảnh cá nhân bằng AI.',
        'Cần xác nhận đồng ý',
      );
      setStep(1);
      return;
    }
    if (!chosenHairStyle) {
      toast.warning(
        'Vui lòng chọn một kiểu tóc muốn thử.',
        'Chưa chọn kiểu tóc',
      );
      return;
    }

    setStep(3);
    setIsProcessingAI(true);
    setTryOnResult(null);
    setAiErrorBanner(null);
    setOriginalImgLoadErr(false);
    setResultImgLoadErr(false);

    try {
      let resolvedImageKey = uploadedInfo?.imageKey;
      if (!resolvedImageKey && uploadPromiseRef.current) {
        const bgUploaded = await uploadPromiseRef.current;
        resolvedImageKey = bgUploaded?.imageKey;
      }

      const result = await executeAITryOnApi({
        hairStyleId: chosenHairStyle.id,
        imageKey: resolvedImageKey,
        imageBase64: !resolvedImageKey ? selectedFile.base64 : undefined,
        consentGiven: true,
        hairStyleName: chosenHairStyle.name,
        customizationOptions: customOptions,
      });

      setTryOnResult(result);
      toast.success(
        `Đã tạo ảnh mô phỏng kiểu "${chosenHairStyle.name}" thành công!`,
        'Hoàn tất thử tóc AI',
      );
    } catch (err: unknown) {
      if (err instanceof AITryOnServiceError) {
        let title = 'Xử lý AI không thành công';
        if (err.code === 'UNSUITABLE_IMAGE') {
          title = 'Ảnh chân dung chưa phù hợp';
        } else if (err.code === 'AI_TIMEOUT') {
          title = 'Quá thời gian xử lý AI';
        } else if (err.code === 'RATE_LIMITED') {
          title = 'Giới hạn lượt thử AI';
        } else if (err.code === 'AI_NOT_CONFIGURED') {
          title = 'Chưa cấu hình dịch vụ AI';
        }
        setAiErrorBanner({
          code: err.code,
          title,
          message: err.message,
        });
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : 'Đã xảy ra lỗi khi kết nối dịch vụ AI.';
        setAiErrorBanner({
          code: 'AI_ERROR',
          title: 'Xử lý AI thất bại',
          message: msg,
        });
      }
    } finally {
      setIsProcessingAI(false);
    }
  };

  // Lưu kết quả thử tóc vào hồ sơ cá nhân
  const handleSaveCurrentResult = async () => {
    if (!isLoggedIn) {
      if (onRequireLogin) {
        onRequireLogin('lưu kết quả thử kiểu tóc');
      } else {
        toast.warning('Vui lòng đăng nhập để lưu kết quả thử kiểu tóc.', 'Yêu cầu đăng nhập');
      }
      return;
    }
    if (!tryOnResult || isSavingResult || tryOnResult.isSaved) return;
    setIsSavingResult(true);
    try {
      const updated = await saveAITryOnResultApi(tryOnResult.id);
      setTryOnResult(updated);
      setSavedHistory((prev) => [
        updated,
        ...prev.filter((item) => item.id !== updated.id),
      ]);
      if (onResultSaved) {
        onResultSaved(updated);
      }
      toast.success(
        'Đã lưu kết quả thử kiểu tóc vào trang cá nhân của bạn!',
        'Đã lưu kết quả',
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể lưu kết quả thử tóc.';
      toast.error(msg, 'Lỗi lưu kết quả');
    } finally {
      setIsSavingResult(false);
    }
  };

  // Xóa một kết quả trong danh sách lịch sử
  const handleDeleteHistoryItem = (item: AITryOnResultRecord) => {
    dialog.confirm({
      title: 'Xóa kết quả thử tóc',
      message: `Bạn có chắc chắn muốn xóa kết quả thử kiểu "${item.hairStyleName}" và dữ liệu ảnh liên quan không?`,
      type: 'danger',
      confirmText: 'Xóa kết quả',
      cancelText: 'Hủy',
      onConfirm: async () => {
        setDeletingId(item.id);
        try {
          await deleteAITryOnResultApi(item.id);
          setSavedHistory((prev) => prev.filter((r) => r.id !== item.id));
          if (tryOnResult?.id === item.id) {
            setTryOnResult(null);
          }
          toast.success(
            'Đã xóa kết quả thử tóc và ảnh liên quan.',
            'Đã xóa thành công',
          );
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : 'Xóa kết quả thất bại.';
          toast.error(msg, 'Lỗi');
        } finally {
          setDeletingId(null);
        }
      },
    });
  };

  // Chuyển sang màn hình đặt lịch với đúng kiểu tóc đã chọn và dịch vụ gợi ý
  const handleBookWithHairStyle = (
    targetHairStyle?: HairStyleItem | null,
    record?: AITryOnResultRecord | null,
  ) => {
    let resolvedStyle = targetHairStyle || chosenHairStyle || hairStyle;

    if (!resolvedStyle && record) {
      resolvedStyle =
        hairStylesList.find(
          (h) =>
            h.id === record.hairStyleId ||
            h.name.toLowerCase() === record.hairStyleName.toLowerCase(),
        ) || {
          ...MOCK_HAIRSTYLES[0],
          id: record.hairStyleId,
          name: record.hairStyleName,
          avatarType: record.avatarType || 'layer_nu',
        };
    }

    if (!resolvedStyle) {
      resolvedStyle = hairStylesList[0] || MOCK_HAIRSTYLES[0];
    }

    const suggestedServiceName =
      record?.suggestedServices?.[0]?.name ||
      tryOnResult?.suggestedServices?.[0]?.name ||
      resolvedStyle.relatedServices?.[0];

    onClose();
    onBookNow(resolvedStyle, suggestedServiceName);
  };

  const handleCloseModal = () => {
    if (isProcessingAI) return;
    setShowPickerSheet(false);
    onClose();
  };

  if (!visible) return null;

  // ================= GIAO DIỆN BƯỚC 1: UPLOAD ẢNH CÁ NHÂN (19_ai_thu_toc_tai_anh.png) =================
  const renderStep1Upload = () => (
    <View>
      <View style={styles.stepHeaderBlock}>
        <View style={styles.titleWithIconRow}>
          <AppIcon name="sparkle" size={19} color="#38BDF8" />
          <Text style={styles.stepMainTitle}>AI thử kiểu tóc</Text>
        </View>
        <Text style={styles.stepSubTitle}>
          Bước 1/3 — Tải ảnh chân dung của bạn lên
        </Text>
      </View>

      {/* Khung chọn ảnh hoặc hiển thị ảnh đã chọn */}
      <View style={styles.uploadCard}>
        {!selectedFile ? (
          <View style={styles.dropzoneContainer}>
            <View style={styles.uploadIconBox}>
              <AppIcon name="image" size={24} color="#38BDF8" />
            </View>
            <Text style={styles.dropzoneTitle}>Tải ảnh chân dung lên</Text>
            <Text style={styles.dropzoneSubtitle}>
              Chọn ảnh từ thư viện, chụp ảnh hoặc dùng ảnh mẫu · JPG, PNG tối đa
              10MB
            </Text>

            <View style={styles.pickButtonsRow}>
              <TouchableOpacity
                style={[styles.primaryBtn, isUploading && styles.disabledBtn]}
                disabled={isUploading}
                onPress={handleOpenDeviceGallery}
                activeOpacity={0.85}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon name="image" size={15} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Chọn từ Thư viện</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.cameraBtn, isUploading && styles.disabledBtn]}
                disabled={isUploading}
                onPress={handleOpenDeviceCamera}
                activeOpacity={0.85}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon name="camera" size={15} color="#38BDF8" />
                  <Text style={styles.cameraBtnText}>Chụp ảnh</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* <TouchableOpacity
              style={[styles.demoPresetBtn, isUploading && styles.disabledBtn]}
              disabled={isUploading}
              onPress={() => setShowPickerSheet(true)}
              activeOpacity={0.85}
            >
              <View style={styles.btnContentRow}>
                <AppIcon name="sparkle" size={14} color="#38BDF8" />
                <Text style={styles.demoPresetBtnText}>
                  Dùng ảnh chân dung mẫu (Demo)
                </Text>
              </View>
            </TouchableOpacity> */}
          </View>
        ) : (
          <View style={styles.selectedPreviewContainer}>
            <View style={styles.portraitPreviewFrame}>
              {isUsingDemoPreset ? (
                <HairstyleAvatar type={selectedPresetAvatar} size={175} />
              ) : (
                <Image
                  source={{ uri: selectedFile.uri }}
                  style={styles.compareActualImage}
                  resizeMode="cover"
                />
              )}
              <View style={styles.fileFormatBadge}>
                <Text style={styles.fileFormatBadgeText}>
                  {selectedFile.mimeType === 'image/png' ? 'PNG' : 'JPG'} ·{' '}
                  {formatFileSize(selectedFile.fileSize)}
                </Text>
              </View>
            </View>

            <Text style={styles.selectedFileNameText} numberOfLines={1}>
              {isUsingDemoPreset ? 'Ảnh chân dung mẫu' : 'Ảnh chân dung của bạn'}
            </Text>

            {isUploading ? (
              <View style={styles.uploadStatusRow}>
                <ActivityIndicator size="small" color="#38BDF8" />
                <Text style={styles.uploadStatusText}>
                  Đang tải ảnh lên...
                </Text>
              </View>
            ) : uploadedInfo ? (
              <View style={styles.uploadedBadge}>
                <Text style={styles.uploadedBadgeText}>
                  ✓ Ảnh đã sẵn sàng để thử kiểu tóc
                </Text>
              </View>
            ) : null}

            <View style={styles.changeRemoveRow}>
              <TouchableOpacity
                style={styles.secondarySmallBtn}
                onPress={() => setShowPickerSheet(true)}
                activeOpacity={0.8}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon name="refresh" size={14} color="#CBD5E1" />
                  <Text style={styles.secondarySmallBtnText}>Đổi ảnh khác</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.dangerSmallBtn}
                onPress={handleRemoveSelectedImage}
                activeOpacity={0.8}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon name="trash" size={14} color="#F87171" />
                  <Text style={styles.dangerSmallBtnText}>Xóa ảnh</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* Thông báo lỗi upload (sai định dạng / vượt dung lượng / thiếu thông tin) */}
      {uploadError ? (
        <View style={styles.errorAlertBox}>
          <View style={styles.titleWithIconRow}>
            <AppIcon name="alert" size={15} color="#F87171" />
            <Text style={styles.errorAlertTitle}>Không thể tiếp tục</Text>
          </View>
          <Text style={styles.errorAlertText}>{uploadError}</Text>
        </View>
      ) : null}

      {/* Checkbox xác nhận đồng ý sử dụng ảnh cá nhân cho AI */}
      <TouchableOpacity
        style={[styles.consentCard, consentGiven && styles.consentCardActive]}
        onPress={() => {
          setConsentGiven((prev) => !prev);
          if (uploadError) setUploadError(null);
        }}
        activeOpacity={0.8}
      >
        <View
          style={[
            styles.checkboxSquare,
            consentGiven && styles.checkboxSquareChecked,
          ]}
        >
          {consentGiven ? <Text style={styles.checkboxTick}>✓</Text> : null}
        </View>
        <View style={styles.consentTextWrapper}>
          <Text style={styles.consentTitle}>
            Đồng ý sử dụng ảnh cá nhân để xử lý bằng AI
          </Text>
          <Text style={styles.consentDescription}>
            Tôi đồng ý gửi ảnh chân dung này tới dịch vụ AI để tạo hình ảnh mô
            phỏng kiểu tóc. Ảnh chỉ phục vụ mục đích thử tóc, được lưu trữ riêng
            tư và có thể xóa bất cứ lúc nào.
          </Text>
        </View>
      </TouchableOpacity>

      {/* Mẹo để có kết quả đẹp chuẩn ảnh 19 */}
      <View style={styles.tipsCard}>
        <Text style={styles.tipsHeading}>Mẹo để có kết quả đẹp</Text>
        <View style={styles.tipItemRow}>
          <Text style={styles.tipBullet}>•</Text>
          <Text style={styles.tipText}>Chụp chính diện, đủ sáng</Text>
        </View>
        <View style={styles.tipItemRow}>
          <Text style={styles.tipBullet}>•</Text>
          <Text style={styles.tipText}>Vén tóc gọn, thấy rõ khuôn mặt</Text>
        </View>
        <View style={styles.tipItemRow}>
          <Text style={styles.tipBullet}>•</Text>
          <Text style={styles.tipText}>Không đeo kính râm, mũ</Text>
        </View>
        <View style={styles.tipItemRow}>
          <Text style={styles.tipBullet}>•</Text>
          <Text style={styles.tipText}>Nền đơn giản</Text>
        </View>

        <View style={styles.privacyFooterNote}>
          <View style={styles.privacyRow}>
            <AppIcon name="lock" size={14} color="#64748B" />
            <Text style={styles.privacyFooterText}>
              Ảnh của bạn được lưu trữ an toàn và chỉ mình bạn truy cập được.
            </Text>
          </View>
        </View>
      </View>

      {/* Nút sang Bước 2 (không bị chặn khi ảnh đang tải ngầm) */}
      <TouchableOpacity
        style={[
          styles.fullWidthPrimaryBtn,
          (!selectedFile || !consentGiven) && styles.disabledBtn,
        ]}
        disabled={!selectedFile || !consentGiven}
        onPress={handleProceedToStep2}
        activeOpacity={0.85}
      >
        <Text style={styles.fullWidthPrimaryBtnText}>
          Tiếp tục chọn kiểu tóc →
        </Text>
      </TouchableOpacity>
    </View>
  );

  // ================= GIAO DIỆN BƯỚC 2: CHỌN KIỂU TÓC (20_ai_thu_toc_chon_kieu_toc.png) =================
  const renderStep2SelectHairstyle = () => (
    <View>
      <View style={styles.stepHeaderBlock}>
        <View style={styles.titleWithIconRow}>
          <AppIcon name="sparkle" size={19} color="#38BDF8" />
          <Text style={styles.stepMainTitle}>AI thử kiểu tóc</Text>
        </View>
        <Text style={styles.stepSubTitle}>
          Bước 2/3 — Chọn kiểu tóc bạn muốn thử
        </Text>
      </View>

      {/* Thẻ ảnh gốc của bạn */}
      <View style={styles.originalSummaryCard}>
        <View style={styles.originalAvatarBox}>
          {isUsingDemoPreset ? (
            <HairstyleAvatar type={selectedPresetAvatar} size={150} />
          ) : selectedFile?.uri ? (
            <Image
              source={{ uri: selectedFile.uri }}
              style={styles.compareActualImage}
              resizeMode="cover"
            />
          ) : (
            <HairstyleAvatar type="layer_nu" size={150} />
          )}
        </View>
        <Text style={styles.originalCaptionText}>Ảnh gốc của bạn</Text>

        <View style={styles.step2ImageActions}>
          <TouchableOpacity
            style={styles.secondarySmallBtn}
            onPress={() => setStep(1)}
            activeOpacity={0.8}
          >
            <Text style={styles.secondarySmallBtnText}>← Đổi / Xóa ảnh</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Danh sách kiểu tóc lấy từ Backend API */}
      {loadingHairStyles ? (
        <View style={styles.centerLoadingBox}>
          <ActivityIndicator size="small" color="#38BDF8" />
          <Text style={styles.uploadStatusText}>
            Đang tải danh sách kiểu tóc...
          </Text>
        </View>
      ) : (
        <View style={styles.hairstylesGrid}>
          {hairStylesList.map((item) => {
            const isSelected = chosenHairStyle?.id === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.hairGridCard,
                  isSelected && styles.hairGridCardSelected,
                ]}
                onPress={() => setChosenHairStyle(item)}
                activeOpacity={0.82}
              >
                <View style={styles.hairGridPreview}>
                  <HairstyleAvatar
                    uri={item.imageUrl}
                    type={item.avatarType}
                    size={96}
                  />
                </View>
                <Text
                  style={[
                    styles.hairGridName,
                    isSelected && styles.hairGridNameSelected,
                  ]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Tùy chỉnh chi tiết cho kiểu tóc đang chọn */}
      {chosenHairStyle ? (() => {
        const optionGroups = getCustomizationOptionsForHairStyle(chosenHairStyle.name);
        if (optionGroups.length === 0) return null;
        const selectedCount = Object.keys(customOptions).length;
        return (
          <View style={styles.customOptionsCard}>
            <View style={styles.customOptionsHeader}>
              <View style={styles.customOptionsTitleCol}>
                <Text style={styles.customOptionsTitle}>
                  Tùy chỉnh kiểu &quot;{chosenHairStyle.name}&quot;
                </Text>
                <Text style={styles.customOptionsSubtitle}>
                  Chọn thêm màu sắc, độ dài, kiểu mái... (không bắt buộc)
                </Text>
              </View>
              {selectedCount > 0 ? (
                <TouchableOpacity
                  style={styles.resetOptionsBtn}
                  onPress={() => setCustomOptions({})}
                  activeOpacity={0.75}
                >
                  <Text style={styles.resetOptionsBtnText}>
                    Đặt lại ({selectedCount})
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {optionGroups.map((group) => (
              <View key={group.key} style={styles.optionGroupBlock}>
                <Text style={styles.optionGroupLabel}>{group.label}</Text>
                <View style={styles.optionChipsWrap}>
                  {group.values.map((val) => {
                    const active = customOptions[group.key] === val;
                    const swatch = group.isColor ? HAIR_COLOR_SWATCHES[val] : undefined;
                    return (
                      <TouchableOpacity
                        key={val}
                        style={[
                          styles.optionChip,
                          active && styles.optionChipActive,
                        ]}
                        onPress={() => handleToggleCustomOption(group.key, val)}
                        activeOpacity={0.8}
                      >
                        {swatch ? (
                          <View
                            style={[
                              styles.colorSwatchDot,
                              { backgroundColor: swatch },
                            ]}
                          />
                        ) : null}
                        <Text
                          style={[
                            styles.optionChipText,
                            active && styles.optionChipTextActive,
                          ]}
                        >
                          {val}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        );
      })() : null}

      {/* Nút Tạo ảnh thử kiểu tóc */}
      <TouchableOpacity
        style={[
          styles.fullWidthPrimaryBtn,
          (!chosenHairStyle || isProcessingAI) && styles.disabledBtn,
        ]}
        disabled={!chosenHairStyle || isProcessingAI}
        onPress={handleRunAITryOn}
        activeOpacity={0.85}
      >
        <View style={styles.btnContentRow}>
          <AppIcon name="sparkle" size={16} color="#FFFFFF" />
          <Text style={styles.fullWidthPrimaryBtnText}>
            Tạo ảnh thử kiểu tóc
          </Text>
        </View>
      </TouchableOpacity>
    </View>
  );

  // ================= GIAO DIỆN BƯỚC 3: ĐANG XỬ LÝ & KẾT QUẢ (21 & 22) =================
  const renderStep3ProcessingAndResult = () => {
    if (isProcessingAI) {
      return (
        <View>
          <View style={styles.stepHeaderBlock}>
            <View style={styles.titleWithIconRow}>
              <AppIcon name="sparkle" size={19} color="#38BDF8" />
              <Text style={styles.stepMainTitle}>AI thử kiểu tóc</Text>
            </View>
            <Text style={styles.stepSubTitle}>
              AI đang tạo hình ảnh mô phỏng...
            </Text>
          </View>

          <View style={styles.processingCard}>
            <View style={styles.spinnerCircle}>
              <ActivityIndicator size="large" color="#3B82F6" />
            </View>
            <Text style={styles.processingTitle}>Đang xử lý ảnh của bạn</Text>
            <Text style={styles.processingSubtitle}>
              Quá trình có thể mất 10–20 giây
            </Text>

            <View style={styles.progressBarTrack}>
              <View style={styles.progressBarFill} />
            </View>
          </View>
        </View>
      );
    }

    if (aiErrorBanner) {
      return (
        <View>
          <View style={styles.stepHeaderBlock}>
            <View style={styles.titleWithIconRow}>
              <AppIcon name="sparkle" size={19} color="#38BDF8" />
              <Text style={styles.stepMainTitle}>Kết quả thử kiểu tóc</Text>
            </View>
            <Text style={styles.stepSubTitle}>
              Rất tiếc, chưa thể tạo ảnh mô phỏng lần này
            </Text>
          </View>

          <View style={styles.failedStateCard}>
            <View style={styles.failedBadgePill}>
              <Text style={styles.failedBadgeText}>
                {aiErrorBanner.code === 'UNSUITABLE_IMAGE'
                  ? 'ẢNH KHÔNG PHÙ HỢP'
                  : 'XỬ LÝ THẤT BẠI'}
              </Text>
            </View>
            <Text style={styles.failedStateTitle}>{aiErrorBanner.title}</Text>
            <Text style={styles.failedStateMessage}>
              {aiErrorBanner.message}
            </Text>

            <View style={styles.failedActionsRow}>
              <TouchableOpacity
                style={styles.secondaryActionBtn}
                onPress={() => {
                  setAiErrorBanner(null);
                  setStep(1);
                }}
                activeOpacity={0.8}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon name="camera" size={14} color="#CBD5E1" />
                  <Text style={styles.secondaryActionBtnText}>
                    Chọn ảnh khác
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.primaryActionBtn}
                onPress={handleRunAITryOn}
                activeOpacity={0.85}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon name="refresh" size={14} color="#FFFFFF" />
                  <Text style={styles.primaryActionBtnText}>Thử lại</Text>
                </View>
              </TouchableOpacity>
            </View>

            {chosenHairStyle ? (
              <TouchableOpacity
                style={styles.bookFallbackBtn}
                onPress={() => handleBookWithHairStyle(chosenHairStyle, null)}
                activeOpacity={0.85}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon name="calendar" size={14} color="#38BDF8" />
                  <Text style={styles.bookFallbackBtnText}>
                    Đặt lịch với kiểu &quot;{chosenHairStyle.name}&quot;
                  </Text>
                </View>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      );
    }

    if (!tryOnResult) {
      return null;
    }

    const originalSourceUri =
      tryOnResult.originalImageUrl || selectedFile?.uri || '';
    const hasOriginalImage = Boolean(originalSourceUri) && !originalImgLoadErr;
    const hasResultImage =
      Boolean(tryOnResult.resultImageUrl) && !resultImgLoadErr;

    return (
      <View>
        <View style={styles.stepHeaderRow}>
          <View style={styles.stepHeaderLeft}>
            <View style={styles.titleWithIconRow}>
              <AppIcon name="sparkle" size={19} color="#38BDF8" />
              <Text style={styles.stepMainTitle}>Kết quả thử kiểu tóc</Text>
            </View>
            <Text style={styles.stepSubTitle}>
              Bước 3/3 — So sánh trước và sau
            </Text>
          </View>

          <TouchableOpacity
            style={styles.compareToggleBtn}
            onPress={() =>
              setCompareMode((prev) =>
                prev === 'vertical' ? 'side_by_side' : 'vertical',
              )
            }
            activeOpacity={0.8}
          >
            <Text style={styles.compareToggleText}>
              {compareMode === 'vertical' ? '◫ Song song' : '▤ Trên/Dưới'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Thông báo hoàn tất thành công */}
        <View style={styles.successBanner}>
          <Text style={styles.successBannerText}>
            ✓ Hoàn tất mô phỏng kiểu &quot;{tryOnResult.hairStyleName}&quot;
            {tryOnResult.processingTimeMs
              ? ` (${(tryOnResult.processingTimeMs / 1000).toFixed(1)}s)`
              : ''}
          </Text>
        </View>

        {Object.keys(customOptions).length > 0 ? (
          <View style={styles.resultCustomSummaryWrap}>
            {Object.values(customOptions).map((val) => (
              <View key={val} style={styles.resultCustomPill}>
                {HAIR_COLOR_SWATCHES[val] ? (
                  <View
                    style={[
                      styles.colorSwatchDot,
                      { backgroundColor: HAIR_COLOR_SWATCHES[val] },
                    ]}
                  />
                ) : null}
                <Text style={styles.resultCustomPillText}>{val}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Giao diện So sánh ảnh Trước / Sau */}
        <View
          key={compareMode}
          style={
            compareMode === 'side_by_side'
              ? styles.compareSideBySideContainer
              : styles.compareVerticalContainer
          }
        >
          {/* Khung ảnh TRƯỚC */}
          <View
            style={[
              styles.compareCard,
              compareMode === 'side_by_side' && styles.compareCardHalf,
            ]}
          >
            <View style={styles.beforeLabelPill}>
              <Text style={styles.beforeLabelText} numberOfLines={1}>
                Trước
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.compareImageBox,
                compareMode === 'side_by_side' && styles.compareImageBoxHalf,
              ]}
              activeOpacity={0.85}
              disabled={!hasOriginalImage}
              onPress={() =>
                originalSourceUri &&
                setZoomedImage({ uri: originalSourceUri, label: 'Ảnh gốc' })
              }
            >
              {hasOriginalImage ? (
                <Image
                  source={{ uri: originalSourceUri }}
                  style={styles.compareActualImage}
                  resizeMode="cover"
                  onError={() => setOriginalImgLoadErr(true)}
                />
              ) : (
                <HairstyleAvatar
                  type={selectedPresetAvatar}
                  size={compareMode === 'side_by_side' ? 120 : 170}
                />
              )}
            </TouchableOpacity>
          </View>

          {/* Khung ảnh SAU */}
          <View
            style={[
              styles.compareCard,
              compareMode === 'side_by_side' && styles.compareCardHalf,
            ]}
          >
            <View style={styles.afterLabelPill}>
              <Text style={styles.afterLabelText} numberOfLines={1}>
                Sau · {tryOnResult.hairStyleName}
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.compareImageBox,
                compareMode === 'side_by_side' && styles.compareImageBoxHalf,
              ]}
              activeOpacity={0.85}
              disabled={!tryOnResult.resultImageUrl}
              onPress={() => {
                if (!tryOnResult.resultImageUrl) return;
                if (resultImgLoadErr) {
                  setResultImgLoadErr(false);
                  setResultImgRetryKey((prev) => prev + 1);
                  return;
                }
                setZoomedImage({
                  uri: tryOnResult.resultImageUrl,
                  label: `Sau · ${tryOnResult.hairStyleName}`,
                });
              }}
            >
              {hasResultImage && tryOnResult.resultImageUrl ? (
                <Image
                  key={`${tryOnResult.resultImageUrl}-${resultImgRetryKey}`}
                  source={{
                    uri:
                      resultImgRetryKey > 0
                        ? `${tryOnResult.resultImageUrl}${
                            tryOnResult.resultImageUrl.includes('?') ? '&' : '?'
                          }r=${resultImgRetryKey}`
                        : tryOnResult.resultImageUrl,
                  }}
                  style={styles.compareActualImage}
                  resizeMode="cover"
                  onError={() => setResultImgLoadErr(true)}
                />
              ) : tryOnResult.resultImageUrl ? (
                <View style={{ alignItems: 'center', justifyContent: 'center', padding: 14, gap: 8 }}>
                  <AppIcon name="refresh" size={24} color="#38BDF8" />
                  <Text style={{ color: '#CBD5E1', fontSize: 12, fontWeight: '600', textAlign: 'center' }}>
                    Không tải được ảnh do mạng chậm.{'\n'}Chạm để tải lại
                  </Text>
                </View>
              ) : (
                <HairstyleAvatar
                  type={
                    tryOnResult.avatarType ||
                    chosenHairStyle?.avatarType ||
                    'uon_xoan_song'
                  }
                  size={compareMode === 'side_by_side' ? 120 : 170}
                />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Cụm nút hành động kết quả AI */}
        {consultationMode ? (
          <View style={styles.resultActionsGrid}>
            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={() => {
                setAiErrorBanner(null);
                setStep(2);
              }}
              activeOpacity={0.8}
            >
              <View style={styles.btnContentRow}>
                <AppIcon name="refresh" size={14} color="#CBD5E1" />
                <Text style={styles.secondaryActionBtnText}>Thử kiểu khác</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.primaryActionBtn}
              onPress={() => {
                const resolved =
                  chosenHairStyle || hairStyle || hairStylesList[0] || MOCK_HAIRSTYLES[0];
                const capturedOptions = { ...customOptions };
                const capturedResult = tryOnResult;
                // Reset phiên thử AI của nhân viên sau khi chốt để lần tư vấn khách tiếp theo bắt đầu sạch sẽ
                setStep(1);
                setTryOnResult(null);
                setSelectedFile(null);
                setUploadedInfo(null);
                setConsentGiven(false);
                setCustomOptions({});
                setAiErrorBanner(null);
                if (onSelectConsultationResult) {
                  onSelectConsultationResult(resolved, capturedOptions, capturedResult);
                } else {
                  handleBookWithHairStyle(resolved, capturedResult);
                }
              }}
              activeOpacity={0.85}
            >
              <View style={styles.btnContentRow}>
                <AppIcon name="scissors" size={14} color="#FFFFFF" />
                <Text style={styles.primaryActionBtnText}>Chọn dịch vụ</Text>
              </View>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.resultActionsGrid}>
              <TouchableOpacity
                style={[
                  styles.primaryActionBtn,
                  (isSavingResult || tryOnResult.isSaved) && styles.savedActionBtn,
                ]}
                disabled={isSavingResult || tryOnResult.isSaved}
                onPress={handleSaveCurrentResult}
                activeOpacity={0.85}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon
                    name={tryOnResult.isSaved ? 'check' : 'bookmark'}
                    size={14}
                    color="#FFFFFF"
                  />
                  <Text style={styles.primaryActionBtnText}>
                    {tryOnResult.isSaved
                      ? 'Đã lưu kết quả'
                      : isSavingResult
                      ? 'Đang lưu...'
                      : 'Lưu kết quả'}
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryActionBtn}
                onPress={() => {
                  setAiErrorBanner(null);
                  setStep(2);
                }}
                activeOpacity={0.8}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon name="refresh" size={14} color="#CBD5E1" />
                  <Text style={styles.secondaryActionBtnText}>Thử kiểu khác</Text>
                </View>
              </TouchableOpacity>
            </View>

            <View style={styles.resultActionsGrid}>
              <TouchableOpacity
                style={styles.secondaryActionBtn}
                onPress={() => {
                  if (!isLoggedIn && onRequireLogin) {
                    onRequireLogin('xem kết quả thử tóc đã lưu');
                    return;
                  }
                  setScreenMode('saved_list');
                  loadHistory();
                }}
                activeOpacity={0.8}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon name="bookmark" size={14} color="#CBD5E1" />
                  <Text style={styles.secondaryActionBtnText}>Kết quả đã lưu</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.primaryActionBtn}
                onPress={() =>
                  handleBookWithHairStyle(chosenHairStyle, tryOnResult)
                }
                activeOpacity={0.85}
              >
                <View style={styles.btnContentRow}>
                  <AppIcon name="calendar" size={14} color="#FFFFFF" />
                  <Text style={styles.primaryActionBtnText}>Đặt lịch kiểu này</Text>
                </View>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    );
  };

  // ================= GIAO DIỆN KẾT QUẢ ĐÃ LƯU (23_ai_thu_toc_ket_qua_da_luu.png) =================
  const renderSavedResultsScreen = () => (
    <View>
      <View style={styles.stepHeaderRow}>
        <View style={styles.stepHeaderLeft}>
          <Text style={styles.stepMainTitle}>Kết quả đã lưu</Text>
          <Text style={styles.stepSubTitle}>
            Các lần thử kiểu tóc của bạn
          </Text>
        </View>

        <TouchableOpacity
          style={styles.compareToggleBtn}
          onPress={() => setScreenMode('wizard')}
          activeOpacity={0.8}
        >
          <Text style={styles.compareToggleText}>+ Thử kiểu mới</Text>
        </TouchableOpacity>
      </View>

      {loadingHistory ? (
        <View style={styles.centerLoadingBox}>
          <ActivityIndicator size="large" color="#38BDF8" />
          <Text style={styles.uploadStatusText}>
            Đang tải lịch sử thử kiểu tóc của bạn...
          </Text>
        </View>
      ) : historyError ? (
        <View style={styles.errorAlertBox}>
          <Text style={styles.errorAlertTitle}>Không thể tải lịch sử</Text>
          <Text style={styles.errorAlertText}>{historyError}</Text>
          <TouchableOpacity
            style={[styles.secondarySmallBtn, styles.retryHistoryBtn]}
            onPress={loadHistory}
          >
            <Text style={styles.secondarySmallBtnText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : savedHistory.length === 0 ? (
        <View style={styles.emptyHistoryCard}>
          <Text style={styles.emptyHistoryTitle}>
            Chưa có kết quả thử kiểu tóc nào
          </Text>
          <Text style={styles.emptyHistoryDesc}>
            Hãy tải ảnh chân dung lên và thử các kiểu tóc xu hướng bằng AI để
            lưu lại vào hồ sơ cá nhân của bạn.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => {
              setScreenMode('wizard');
              setStep(1);
            }}
            activeOpacity={0.85}
          >
            <View style={styles.btnContentRow}>
              <AppIcon name="sparkle" size={15} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Thử kiểu tóc ngay</Text>
            </View>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.savedGrid}>
          {savedHistory.map((item) => {
            const isDeleting = deletingId === item.id;
            return (
              <View key={item.id} style={styles.savedGridCard}>
                <TouchableOpacity
                  style={styles.savedPreviewBox}
                  onPress={() => {
                    setTryOnResult(item);
                    setIsUsingDemoPreset(item.cost === 0);
                    setScreenMode('wizard');
                    setStep(3);
                  }}
                  activeOpacity={0.85}
                >
                  {item.resultImageUrl && item.cost !== 0 ? (
                    <Image
                      source={{ uri: item.resultImageUrl }}
                      style={styles.compareActualImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <HairstyleAvatar
                      type={item.avatarType || 'layer_nu'}
                      size={105}
                    />
                  )}
                </TouchableOpacity>

                <Text style={styles.savedHairName} numberOfLines={1}>
                  {item.hairStyleName}
                </Text>
                <Text style={styles.savedDateText}>
                  {formatDateShort(item.createdAt)}
                </Text>

                <View style={styles.savedCardActions}>
                  <TouchableOpacity
                    style={styles.savedBookPill}
                    disabled={isDeleting}
                    onPress={() => handleBookWithHairStyle(null, item)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.savedBookPillText}>Đặt lịch</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.savedDeletePill,
                      isDeleting && styles.disabledBtn,
                    ]}
                    disabled={isDeleting}
                    onPress={() => handleDeleteHistoryItem(item)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.savedDeletePillText}>
                      {isDeleting ? '...' : 'Xóa'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={handleCloseModal}
    >
      <View style={styles.fullScreenContainer}>
        <StatusBar barStyle="light-content" />

        {/* Thanh điều hướng trên cùng chuẩn ảnh 19-23 */}
        <View style={styles.topNavBar}>
          <TouchableOpacity
            style={styles.navCircleBtn}
            disabled={isProcessingAI}
            onPress={handleCloseModal}
            activeOpacity={0.75}
          >
            <Text style={styles.navBackIcon}>‹</Text>
          </TouchableOpacity>

          <Text style={styles.topNavTitle}>
            {consultationMode ? 'Tư vấn AI tại quán' : 'AI thử tóc'}
          </Text>

          {consultationMode ? (
            <View style={{ width: 64 }} />
          ) : (
            <TouchableOpacity
              style={[
                styles.navHistoryBtn,
                screenMode === 'saved_list' && styles.navHistoryBtnActive,
              ]}
              disabled={isProcessingAI}
              onPress={() => {
                if (screenMode === 'saved_list') {
                  setScreenMode('wizard');
                } else {
                  if (!isLoggedIn && onRequireLogin) {
                    onRequireLogin('xem kết quả thử tóc đã lưu');
                    return;
                  }
                  setScreenMode('saved_list');
                  loadHistory();
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.navHistoryBtnText}>
                {screenMode === 'saved_list' ? 'Thử tóc' : 'Đã lưu'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {screenMode === 'saved_list'
            ? renderSavedResultsScreen()
            : step === 1
            ? renderStep1Upload()
            : step === 2
            ? renderStep2SelectHairstyle()
            : renderStep3ProcessingAndResult()}
        </ScrollView>

        {/* Bottom Sheet chọn ảnh chân dung mẫu (Demo) hoặc Thư viện / Camera */}
        {showPickerSheet ? (
          <View style={styles.sheetOverlay}>
            <View style={styles.sheetContainer}>
              <Text style={styles.sheetTitle}>
                Chọn ảnh chân dung (Hỗ trợ Demo & Thiết bị)
              </Text>
              <Text style={styles.sheetSubtitle}>
                Chọn nhanh ảnh chân dung mẫu bên dưới để demo trên máy ảo, hoặc
                lấy từ Thư viện/Camera
              </Text>

              {DEMO_PORTRAIT_PRESETS.map((preset) => (
                <TouchableOpacity
                  key={preset.id}
                  style={styles.sheetOptionBtn}
                  onPress={() =>
                    handlePickOrCaptureImage(
                      {
                        uri: `data:${preset.mimeType};base64,${preset.base64}`,
                        fileName: preset.fileName,
                        mimeType: preset.mimeType,
                        fileSize: preset.fileSize,
                        base64: preset.base64,
                        source: 'library',
                      },
                      {
                        isDemo: true,
                        avatarPreview: preset.avatarPreview,
                      },
                    )
                  }
                  activeOpacity={0.8}
                >
                  <View style={styles.sheetOptionAvatarBox}>
                    <HairstyleAvatar type={preset.avatarPreview} size={42} />
                  </View>
                  <View style={styles.sheetOptionInfo}>
                    <Text style={styles.sheetOptionTitle}>{preset.label}</Text>
                    <Text style={styles.sheetOptionMeta}>
                      {preset.subLabel}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}

              <View style={styles.sheetDeviceRow}>
                <TouchableOpacity
                  style={styles.sheetDeviceBtn}
                  onPress={handleOpenDeviceGallery}
                  activeOpacity={0.8}
                >
                  <View style={styles.btnContentRow}>
                    <AppIcon name="image" size={15} color="#E2E8F0" />
                    <Text style={styles.sheetDeviceBtnText}>
                      Mở Thư viện máy
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sheetDeviceBtn}
                  onPress={handleOpenDeviceCamera}
                  activeOpacity={0.8}
                >
                  <View style={styles.btnContentRow}>
                    <AppIcon name="camera" size={15} color="#E2E8F0" />
                    <Text style={styles.sheetDeviceBtnText}>Mở Camera</Text>
                  </View>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.sheetCancelBtn}
                onPress={() => setShowPickerSheet(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.sheetCancelText}>Đóng</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* Full-screen phóng to ảnh kết quả */}
        {zoomedImage ? (
          <View style={[styles.zoomOverlay, StyleSheet.absoluteFill]}>
            <View style={styles.zoomTopBar}>
              <View style={styles.zoomLabelPill}>
                <Text style={styles.zoomLabelText} numberOfLines={1}>
                  {zoomedImage.label}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.zoomCloseBtn}
                onPress={() => setZoomedImage(null)}
                activeOpacity={0.8}
              >
                <AppIcon name="close" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.zoomImageArea}
              activeOpacity={1}
              onPress={() => setZoomedImage(null)}
            >
              <Image
                source={{ uri: zoomedImage.uri }}
                style={styles.zoomFullImage}
                resizeMode="contain"
              />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fullScreenContainer: {
    flex: 1,
    backgroundColor: '#050B17',
  },
  topNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop:
      Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 12 : 44,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#122038',
    backgroundColor: '#081224',
  },
  navCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#13233C',
    borderWidth: 1,
    borderColor: '#1E3254',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBackIcon: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '300',
    marginTop: -2,
  },
  topNavTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  navHistoryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#13233C',
    borderWidth: 1,
    borderColor: '#254473',
  },
  navHistoryBtnActive: {
    backgroundColor: '#2563EB',
    borderColor: '#3B82F6',
  },
  navHistoryBtnText: {
    color: '#E2E8F0',
    fontSize: 12.5,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 48,
  },
  stepHeaderBlock: {
    marginBottom: 16,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  stepHeaderLeft: {
    flex: 1,
  },
  stepMainTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  stepSubTitle: {
    color: '#8E9CAE',
    fontSize: 13.5,
  },
  uploadCard: {
    backgroundColor: '#0E1A2F',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1B2E4F',
    padding: 22,
    marginBottom: 14,
    alignItems: 'center',
  },
  dropzoneContainer: {
    alignItems: 'center',
    paddingVertical: 10,
    width: '100%',
  },
  uploadIconBox: {
    width: 66,
    height: 66,
    borderRadius: 18,
    backgroundColor: '#162847',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  uploadArrowIcon: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
  },
  dropzoneTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  dropzoneSubtitle: {
    color: '#8E9CAE',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 19,
  },
  pickButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginBottom: 10,
  },
  primaryBtn: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  cameraBtn: {
    backgroundColor: '#162847',
    borderWidth: 1,
    borderColor: '#3B82F6',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBtnText: {
    color: '#60A5FA',
    fontSize: 13.5,
    fontWeight: '700',
  },
  demoPresetBtn: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: '#38BDF8',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoPresetBtnText: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '700',
  },
  selectedPreviewContainer: {
    width: '100%',
    alignItems: 'center',
  },
  portraitPreviewFrame: {
    width: 210,
    height: 210,
    borderRadius: 20,
    backgroundColor: '#152744',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 10,
    position: 'relative',
  },
  fileFormatBadge: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: 'rgba(5, 11, 23, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  fileFormatBadgeText: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
  },
  selectedFileNameText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  uploadStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  uploadStatusText: {
    color: '#94A3B8',
    fontSize: 12.5,
  },
  uploadedBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 12,
  },
  uploadedBadgeText: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '700',
  },
  changeRemoveRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  secondarySmallBtn: {
    backgroundColor: '#162847',
    borderWidth: 1,
    borderColor: '#254473',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  secondarySmallBtnText: {
    color: '#93C5FD',
    fontSize: 12.5,
    fontWeight: '700',
  },
  dangerSmallBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  dangerSmallBtnText: {
    color: '#FCA5A5',
    fontSize: 12.5,
    fontWeight: '700',
  },
  errorAlertBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  errorAlertTitle: {
    color: '#FCA5A5',
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  errorAlertText: {
    color: '#FECACA',
    fontSize: 12.5,
    lineHeight: 18,
  },
  consentCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#0E1A2F',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1B2E4F',
    padding: 14,
    marginBottom: 14,
    gap: 12,
  },
  consentCardActive: {
    borderColor: '#3B82F6',
    backgroundColor: '#112240',
  },
  checkboxSquare: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#64748B',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxSquareChecked: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  checkboxTick: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  consentTextWrapper: {
    flex: 1,
  },
  consentTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  consentDescription: {
    color: '#8E9CAE',
    fontSize: 12,
    lineHeight: 17,
  },
  tipsCard: {
    backgroundColor: '#0E1A2F',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1B2E4F',
    padding: 18,
    marginBottom: 18,
  },
  tipsHeading: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  tipItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  tipBullet: {
    color: '#60A5FA',
    fontSize: 15,
    fontWeight: '700',
  },
  tipText: {
    color: '#94A3B8',
    fontSize: 13.5,
  },
  privacyFooterNote: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#172946',
  },
  privacyFooterText: {
    color: '#8E9CAE',
    fontSize: 12,
    lineHeight: 17,
  },
  fullWidthPrimaryBtn: {
    backgroundColor: '#4B8BF5',
    borderRadius: 22,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidthPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  originalSummaryCard: {
    backgroundColor: '#0E1A2F',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1B2E4F',
    padding: 18,
    alignItems: 'center',
    marginBottom: 16,
  },
  originalAvatarBox: {
    width: 220,
    height: 190,
    borderRadius: 18,
    backgroundColor: '#162847',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 8,
  },
  originalCaptionText: {
    color: '#94A3B8',
    fontSize: 13.5,
    marginBottom: 10,
  },
  step2ImageActions: {
    flexDirection: 'row',
    gap: 10,
  },
  centerLoadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 10,
  },
  hairstylesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 18,
  },
  hairGridCard: {
    width: '48%',
    backgroundColor: '#0E1A2F',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#1B2E4F',
    padding: 10,
    alignItems: 'center',
  },
  hairGridCardSelected: {
    borderColor: '#60A5FA',
    backgroundColor: '#132647',
  },
  hairGridPreview: {
    width: '100%',
    height: 112,
    borderRadius: 14,
    backgroundColor: '#162847',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 8,
  },
  hairGridName: {
    color: '#E2E8F0',
    fontSize: 13.5,
    fontWeight: '700',
  },
  hairGridNameSelected: {
    color: '#60A5FA',
  },
  processingCard: {
    backgroundColor: '#0E1A2F',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#1B2E4F',
    paddingVertical: 38,
    paddingHorizontal: 22,
    alignItems: 'center',
    marginTop: 12,
  },
  spinnerCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#152744',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  processingTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 6,
  },
  processingSubtitle: {
    color: '#8E9CAE',
    fontSize: 13.5,
    marginBottom: 20,
  },
  progressBarTrack: {
    width: '100%',
    height: 10,
    borderRadius: 5,
    backgroundColor: '#1E3254',
    overflow: 'hidden',
    marginBottom: 14,
  },
  progressBarFill: {
    width: '68%',
    height: '100%',
    backgroundColor: '#4B8BF5',
    borderRadius: 5,
  },
  processingStatusCaption: {
    color: '#8E9CAE',
    fontSize: 13,
  },
  failedStateCard: {
    backgroundColor: '#0E1A2F',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EF4444',
    padding: 20,
    alignItems: 'center',
  },
  failedBadgePill: {
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 10,
  },
  failedBadgeText: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '800',
  },
  failedStateTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  failedStateMessage: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 18,
  },
  failedActionsRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginBottom: 12,
  },
  bookFallbackBtn: {
    width: '100%',
    backgroundColor: '#162847',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  bookFallbackBtnText: {
    color: '#93C5FD',
    fontSize: 13.5,
    fontWeight: '700',
  },
  compareToggleBtn: {
    backgroundColor: '#13233C',
    borderWidth: 1,
    borderColor: '#254473',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  compareToggleText: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '700',
  },
  successBanner: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  successBannerText: {
    color: '#6EE7B7',
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  compareVerticalContainer: {
    gap: 14,
    marginBottom: 16,
  },
  compareSideBySideContainer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 16,
  },
  compareCard: {
    backgroundColor: '#0E1A2F',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1B2E4F',
    padding: 14,
    alignItems: 'center',
  },
  compareCardHalf: {
    flex: 1,
    minWidth: 0,
    padding: 10,
    overflow: 'hidden',
  },
  beforeLabelPill: {
    backgroundColor: '#162847',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 10,
  },
  beforeLabelText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  afterLabelPill: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 10,
  },
  afterLabelText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  compareImageBox: {
    width: '100%',
    height: 215,
    borderRadius: 16,
    backgroundColor: '#162847',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  compareImageBoxHalf: {
    height: 185,
  },
  compareActualImage: {
    width: '100%',
    height: '100%',
  },
  resultActionsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  primaryActionBtn: {
    flex: 1,
    backgroundColor: '#4B8BF5',
    borderRadius: 20,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedActionBtn: {
    backgroundColor: '#10B981',
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    flex: 1,
    backgroundColor: '#0E1A2F',
    borderWidth: 1.2,
    borderColor: '#3B82F6',
    borderRadius: 20,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionBtnText: {
    color: '#60A5FA',
    fontSize: 14,
    fontWeight: '700',
  },
  retryHistoryBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  emptyHistoryCard: {
    backgroundColor: '#0E1A2F',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1B2E4F',
    padding: 24,
    alignItems: 'center',
  },
  emptyHistoryTitle: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptyHistoryDesc: {
    color: '#8E9CAE',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  savedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  savedGridCard: {
    width: '48%',
    backgroundColor: '#0E1A2F',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1B2E4F',
    padding: 12,
  },
  savedPreviewBox: {
    width: '100%',
    height: 135,
    borderRadius: 14,
    backgroundColor: '#162847',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 10,
  },
  savedHairName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  savedDateText: {
    color: '#8E9CAE',
    fontSize: 12,
    marginBottom: 10,
  },
  savedCardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  savedBookPill: {
    flex: 1.2,
    backgroundColor: '#4B8BF5',
    borderRadius: 14,
    paddingVertical: 7,
    alignItems: 'center',
  },
  savedBookPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  savedDeletePill: {
    flex: 1,
    backgroundColor: '#0E1A2F',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 14,
    paddingVertical: 7,
    alignItems: 'center',
  },
  savedDeletePillText: {
    color: '#60A5FA',
    fontSize: 12,
    fontWeight: '700',
  },
  sheetOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(5, 11, 23, 0.82)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  sheetContainer: {
    backgroundColor: '#101E36',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#223B66',
    padding: 18,
  },
  sheetTitle: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  sheetSubtitle: {
    color: '#8E9CAE',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
  sheetOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B1528',
    borderWidth: 1,
    borderColor: '#1D3256',
    borderRadius: 14,
    padding: 10,
    marginBottom: 8,
    gap: 12,
  },
  sheetOptionAvatarBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#162847',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sheetOptionInfo: {
    flex: 1,
  },
  sheetOptionTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  sheetOptionMeta: {
    color: '#8E9CAE',
    fontSize: 11.5,
  },
  sheetDeviceRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
    marginBottom: 8,
  },
  sheetDeviceBtn: {
    flex: 1,
    backgroundColor: '#162847',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  sheetDeviceBtnText: {
    color: '#60A5FA',
    fontSize: 12.5,
    fontWeight: '700',
  },
  sheetCancelBtn: {
    marginTop: 2,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: '#1A2B49',
    alignItems: 'center',
  },
  sheetCancelText: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '700',
  },
  titleWithIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  zoomOverlay: {
    backgroundColor: 'rgba(2, 6, 15, 0.96)',
    zIndex: 999,
    paddingTop:
      Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 10 : 52,
    paddingBottom: 28,
    paddingHorizontal: 16,
  },
  zoomTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  zoomLabelPill: {
    flexShrink: 1,
    backgroundColor: 'rgba(16, 28, 49, 0.9)',
    borderWidth: 1,
    borderColor: '#253D66',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  zoomLabelText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  zoomCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomImageArea: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomFullImage: {
    width: '100%',
    height: '100%',
  },
  customOptionsCard: {
    backgroundColor: '#0E1B31',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E3356',
    padding: 14,
    marginBottom: 16,
    gap: 12,
  },
  customOptionsHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  customOptionsTitleCol: {
    flex: 1,
  },
  customOptionsTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  customOptionsSubtitle: {
    color: '#8E9CAE',
    fontSize: 12,
    marginTop: 2,
  },
  resetOptionsBtn: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  resetOptionsBtnText: {
    color: '#38BDF8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  optionGroupBlock: {
    gap: 7,
  },
  optionGroupLabel: {
    color: '#CBD5E1',
    fontSize: 12.5,
    fontWeight: '700',
  },
  optionChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  optionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#132440',
    borderWidth: 1,
    borderColor: '#233B63',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  optionChipActive: {
    backgroundColor: 'rgba(59, 130, 246, 0.22)',
    borderColor: '#3B82F6',
  },
  optionChipText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  optionChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  colorSwatchDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  resultCustomSummaryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  resultCustomPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#12223C',
    borderWidth: 1,
    borderColor: '#233B63',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  resultCustomPillText: {
    color: '#CBD5E1',
    fontSize: 11.5,
    fontWeight: '600',
  },
});
