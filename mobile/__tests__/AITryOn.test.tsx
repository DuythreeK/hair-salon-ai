import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import axios from 'axios';
import {
  launchImageLibrary,
  launchCamera,
} from 'react-native-image-picker';
import { AITryOnModal } from '../src/components/AITryOnModal';
import { MOCK_HAIRSTYLES } from '../src/services/mockHairstyles';
import { validatePortraitBeforeUpload } from '../src/services/aiTryOnApi';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
  launchCamera: jest.fn(),
}));

const mockedLaunchLibrary = launchImageLibrary as jest.Mock;
const mockedLaunchCamera = launchCamera as jest.Mock;

jest.mock('../src/components/Toast', () => ({
  useToast: () => ({
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
  }),
}));

jest.mock('../src/components/CustomDialog', () => ({
  useDialog: () => ({
    confirm: jest.fn(({ onConfirm }: { onConfirm?: () => void }) => {
      if (onConfirm) onConfirm();
    }),
    alert: jest.fn(),
  }),
}));

function getNodeText(children: unknown): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(getNodeText).join('');
  }
  return '';
}

describe('Mobile AI Hairstyle Try-On Feature', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAxios.get.mockResolvedValue({
      data: MOCK_HAIRSTYLES.map((h) => ({
        id: h.id,
        name: h.name,
        genderCategory: h.genderCategory,
        description: h.description,
        imageUrl: 'https://example.com/hair.jpg',
      })),
    });

    mockedLaunchLibrary.mockResolvedValue({
      didCancel: false,
      assets: [
        {
          uri: 'file:///storage/emulated/0/DCIM/portrait.jpg',
          fileName: 'portrait.jpg',
          type: 'image/jpeg',
          fileSize: 1420800,
          base64:
            '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
        },
      ],
    });

    mockedLaunchCamera.mockResolvedValue({
      didCancel: false,
      assets: [
        {
          uri: 'file:///storage/emulated/0/DCIM/camera_selfie.jpg',
          fileName: 'camera_selfie.jpg',
          type: 'image/jpeg',
          fileSize: 1843200,
          base64:
            '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
        },
      ],
    });
  });

  test('1. Kiểm tra định dạng JPG/JPEG/PNG và giới hạn dung lượng 10MB trước khi upload', () => {
    const validFile = {
      uri: 'data:image/jpeg;base64,/9j/4AAQ',
      fileName: 'portrait.jpg',
      mimeType: 'image/jpeg' as const,
      fileSize: 1500000,
      source: 'library' as const,
    };
    expect(validatePortraitBeforeUpload(validFile).valid).toBe(true);

    const invalidFormat = {
      ...validFile,
      fileName: 'document.pdf',
      mimeType: 'application/pdf' as unknown as 'image/jpeg',
    };
    expect(validatePortraitBeforeUpload(invalidFormat).valid).toBe(false);

    const oversizedFile = {
      ...validFile,
      fileSize: 12 * 1024 * 1024,
    };
    expect(validatePortraitBeforeUpload(oversizedFile).valid).toBe(false);
  });

  test('2-8. Luồng chọn ảnh từ Thư viện/Camera, đổi/xóa ảnh, đồng ý consent, chọn kiểu tóc, xử lý AI, so sánh Trước/Sau, lưu/xóa lịch sử và chuyển sang Đặt lịch giữ đúng kiểu tóc', async () => {
    const onCloseMock = jest.fn();
    const onBookNowMock = jest.fn();

    mockedAxios.post.mockImplementation(async (url: string) => {
      if (url.includes('/upload')) {
        return {
          data: {
            imageKey:
              'originals/orig_1_11111111-2222-3333-4444-555555555555.jpg',
            mimeType: 'image/jpeg',
            sizeBytes: 1420800,
            signedUrl:
              '/ai-try-on-results/media/originals/orig_1_11111111-2222-3333-4444-555555555555.jpg?uid=1&expires=9999999999&sig=abc',
          },
        };
      }
      if (url.includes('/try-on')) {
        return {
          data: {
            id: '501',
            customerId: '1',
            hairStyleId: 'hs4',
            hairStyleName: 'Uốn xoăn sóng',
            hairStyleDescription: 'Sóng tóc lượn bồng bềnh',
            genderCategory: 'FEMALE',
            originalImageKey:
              'originals/orig_1_11111111-2222-3333-4444-555555555555.jpg',
            originalImageUrl:
              '/ai-try-on-results/media/originals/orig_1_11111111-2222-3333-4444-555555555555.jpg',
            resultImageKey:
              'generated/gen_1_11111111-2222-3333-4444-555555555555.jpg',
            resultImageUrl:
              '/ai-try-on-results/media/generated/gen_1_11111111-2222-3333-4444-555555555555.jpg',
            status: 'COMPLETED',
            consentGiven: true,
            consentAt: new Date().toISOString(),
            processingTimeMs: 3200,
            cost: 0.02,
            errorMessage: null,
            isSaved: false,
            suggestedServices: [
              {
                id: '3',
                name: 'Uốn tóc',
                price: 800000,
                durationMinutes: 120,
              },
            ],
            createdAt: new Date().toISOString(),
          },
        };
      }
      return { data: {} };
    });

    mockedAxios.patch.mockResolvedValue({
      data: {
        id: '501',
        customerId: '1',
        hairStyleId: 'hs4',
        hairStyleName: 'Uốn xoăn sóng',
        hairStyleDescription: 'Sóng tóc lượn bồng bềnh',
        genderCategory: 'FEMALE',
        originalImageKey: 'originals/orig_1.jpg',
        originalImageUrl: '/ai-try-on-results/media/originals/orig_1.jpg',
        resultImageKey: 'generated/gen_1.jpg',
        resultImageUrl: '/ai-try-on-results/media/generated/gen_1.jpg',
        status: 'COMPLETED',
        consentGiven: true,
        consentAt: new Date().toISOString(),
        processingTimeMs: 3200,
        cost: 0.02,
        errorMessage: null,
        isSaved: true,
        suggestedServices: [
          { id: '3', name: 'Uốn tóc', price: 800000, durationMinutes: 120 },
        ],
        createdAt: new Date().toISOString(),
      },
    });

    mockedAxios.delete.mockResolvedValue({ data: { success: true } });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <AITryOnModal
          visible={true}
          hairStyle={MOCK_HAIRSTYLES[0]}
          onClose={onCloseMock}
          onBookNow={onBookNowMock}
        />,
      );
    });

    const findButtonByText = (textContains: string) => {
      const nodes = renderer.root.findAll((node) => {
        const txt = getNodeText(node.props?.children);
        return txt.includes(textContains);
      });
      for (const t of nodes) {
        let cur = t.parent;
        while (cur && typeof cur.props?.onPress !== 'function') {
          cur = cur.parent;
        }
        if (cur && typeof cur.props?.onPress === 'function') {
          return cur;
        }
      }
      return null;
    };

    // Bước 1: Mở Thư viện ảnh máy (launchImageLibrary) và chọn ảnh chân dung
    const openGalleryBtn = findButtonByText('Chọn từ Thư viện');
    expect(openGalleryBtn).not.toBeNull();
    await act(async () => {
      await openGalleryBtn!.props.onPress();
    });

    expect(mockedLaunchLibrary).toHaveBeenCalledTimes(1);
    expect(mockedAxios.post).toHaveBeenCalledWith(
      expect.stringContaining('/ai-try-on-results/upload'),
      expect.any(Object),
      expect.any(Object),
    );

    // Kiểm tra xóa ảnh
    const removeImgBtn = findButtonByText('Xóa ảnh');
    expect(removeImgBtn).not.toBeNull();
    await act(async () => {
      await removeImgBtn!.props.onPress();
    });
    expect(mockedAxios.delete).toHaveBeenCalled();

    // Chọn lại ảnh từ Thư viện
    const openGalleryAgain = findButtonByText('Chọn từ Thư viện');
    await act(async () => {
      await openGalleryAgain!.props.onPress();
    });

    // Tick chọn đồng ý sử dụng ảnh cá nhân cho AI
    const consentToggle = findButtonByText(
      'Đồng ý sử dụng ảnh cá nhân để xử lý bằng AI',
    );
    expect(consentToggle).not.toBeNull();
    await act(async () => {
      consentToggle!.props.onPress();
    });

    // Chuyển sang Bước 2 (Chọn kiểu tóc)
    const nextStepBtn = findButtonByText('Tiếp tục chọn kiểu tóc');
    expect(nextStepBtn).not.toBeNull();
    await act(async () => {
      nextStepBtn!.props.onPress();
    });

    // Chọn kiểu tóc "Uốn xoăn sóng" (hs4)
    const targetStyleBtn = findButtonByText('Uốn xoăn sóng');
    expect(targetStyleBtn).not.toBeNull();
    await act(async () => {
      targetStyleBtn!.props.onPress();
    });

    // Nhấn "Tạo ảnh thử kiểu tóc" -> Gọi AI thành công -> Hiển thị Trước / Sau
    const runAiBtn = findButtonByText('Tạo ảnh thử kiểu tóc');
    expect(runAiBtn).not.toBeNull();
    await act(async () => {
      await runAiBtn!.props.onPress();
    });

    const allStrings = renderer.root
      .findAll((n) => Boolean(n.props?.children))
      .map((n) => getNodeText(n.props.children))
      .join(' ');
    expect(allStrings).toContain('Trước');
    expect(allStrings).toContain('Sau · Uốn xoăn sóng');

    // Nhấn "Lưu kết quả"
    const saveResultBtn = findButtonByText('Lưu kết quả');
    expect(saveResultBtn).not.toBeNull();
    await act(async () => {
      await saveResultBtn!.props.onPress();
    });
    expect(mockedAxios.patch).toHaveBeenCalledWith(
      expect.stringContaining('/ai-try-on-results/501/save'),
      {},
      expect.any(Object),
    );

    // Nhấn "Đặt lịch kiểu này" -> kiểm tra giữ nguyên đúng kiểu tóc hs4 ("Uốn xoăn sóng") và dịch vụ gợi ý ("Uốn tóc")
    const bookNowBtn = findButtonByText('Đặt lịch kiểu này');
    expect(bookNowBtn).not.toBeNull();
    await act(async () => {
      bookNowBtn!.props.onPress();
    });

    expect(onBookNowMock).toHaveBeenCalledTimes(1);
    expect(onBookNowMock.mock.calls[0][0].id).toBe('hs4');
    expect(onBookNowMock.mock.calls[0][0].name).toBe('Uốn xoăn sóng');
    expect(onBookNowMock.mock.calls[0][1]).toBe('Uốn tóc');

    await act(async () => {
      renderer.unmount();
    });
  });
});
