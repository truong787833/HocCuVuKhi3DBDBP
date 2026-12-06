package vn.bdbp.vukhi3d

import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import vn.bdbp.vukhi3d.data.AppConfig
import vn.bdbp.vukhi3d.data.OtaCheckState
import vn.bdbp.vukhi3d.data.WeaponInfo
import vn.bdbp.vukhi3d.data.WeaponRepository
import vn.bdbp.vukhi3d.ota.OtaUpdater
import vn.bdbp.vukhi3d.ui.components.OtaDialog
import vn.bdbp.vukhi3d.ui.screens.HomeScreen
import vn.bdbp.vukhi3d.ui.screens.WeaponDetailScreen
import vn.bdbp.vukhi3d.ui.theme.HocCuVuKhiTheme
import vn.bdbp.vukhi3d.ui.theme.MilitaryGreenDark
import vn.bdbp.vukhi3d.ui.theme.StarYellow
import java.io.File

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        OtaUpdater.cleanupOldOtaFiles(applicationContext)
        setContent {
            HocCuVuKhiTheme {
                HocCuVuKhiApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HocCuVuKhiApp() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbarHostState = remember { SnackbarHostState() }

    var customWeapons by remember { mutableStateOf(WeaponRepository.getCustomWeapons(context)) }
    val allWeapons = remember(customWeapons) {
        WeaponRepository.getBuiltInWeapons() + customWeapons
    }

    var selectedWeapon by remember { mutableStateOf<WeaponInfo?>(null) }
    var isFullscreen by remember { mutableStateOf(false) }

    var showOtaDialog by remember { mutableStateOf(false) }
    var otaUrlText by remember { mutableStateOf(WeaponRepository.getOtaUrl(context)) }
    var otaCheckState by remember { mutableStateOf<OtaCheckState>(OtaCheckState.Idle) }

    val glbPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            val result = WeaponRepository.importCustomGlb(context, uri)
            result.onSuccess { imported ->
                customWeapons = WeaponRepository.getCustomWeapons(context)
                selectedWeapon = imported
                scope.launch {
                    snackbarHostState.showSnackbar("Đã nạp mô hình 3D: ${imported.name}")
                }
            }.onFailure { err ->
                scope.launch {
                    snackbarHostState.showSnackbar("Lỗi nạp file .glb: ${err.message}")
                }
            }
        }
    }

    BackHandler(enabled = selectedWeapon != null) {
        if (isFullscreen) {
            isFullscreen = false
        } else {
            selectedWeapon = null
        }
    }

    Scaffold(
        topBar = {
            if (!isFullscreen) {
                TopAppBar(
                    navigationIcon = {
                        if (selectedWeapon != null) {
                            IconButton(onClick = { selectedWeapon = null }) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                    contentDescription = "Quay lại",
                                    tint = Color.White
                                )
                            }
                        }
                    },
                    title = {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            if (selectedWeapon == null) {
                                Image(
                                    painter = painterResource(id = R.drawable.bdbp_logo),
                                    contentDescription = "Biểu trưng BĐBP",
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(CircleShape)
                                        .border(1.5.dp, StarYellow, CircleShape)
                                        .background(Color.White, CircleShape)
                                )
                            }
                            Column {
                                Text(
                                    text = selectedWeapon?.name ?: "HỌC CỤ VŨ KHÍ 3D - BĐBP",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = Color.White
                                )
                                Text(
                                    text = selectedWeapon?.subtitle
                                        ?: "Mô hình 3D 360° ngoại tuyến • v${AppConfig.VERSION_NAME}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = StarYellow
                                )
                            }
                        }
                    },
                    actions = {
                        if (selectedWeapon == null) {
                            IconButton(
                                onClick = {
                                    otaCheckState = OtaCheckState.Idle
                                    showOtaDialog = true
                                }
                            ) {
                                Icon(
                                    imageVector = Icons.Default.SystemUpdate,
                                    contentDescription = "Kiểm tra cập nhật OTA",
                                    tint = StarYellow
                                )
                            }
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = MilitaryGreenDark)
                )
            }
        },
        floatingActionButton = {
            if (selectedWeapon == null) {
                ExtendedFloatingActionButton(
                    onClick = { glbPickerLauncher.launch(arrayOf("*/*")) },
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = Color.White,
                    icon = { Icon(Icons.Default.Add, contentDescription = null) },
                    text = { Text("Thêm mô hình 3D (.glb)", fontWeight = FontWeight.Bold) }
                )
            }
        },
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) }
    ) { innerPadding ->
        Box(modifier = Modifier.padding(innerPadding)) {
            AnimatedContent(
                targetState = selectedWeapon,
                transitionSpec = {
                    fadeIn(tween(220)).togetherWith(fadeOut(tween(180)))
                },
                label = "screenTransition"
            ) { weapon ->
                if (weapon == null) {
                    HomeScreen(
                        weapons = allWeapons,
                        onSelectWeapon = {
                            isFullscreen = false
                            selectedWeapon = it
                        }
                    )
                } else {
                    WeaponDetailScreen(
                        weapon = weapon,
                        isFullscreen = isFullscreen,
                        onToggleFullscreen = { isFullscreen = it }
                    )
                }
            }
        }
    }

    if (showOtaDialog) {
        OtaDialog(
            otaState = otaCheckState,
            otaUrlText = otaUrlText,
            onOtaUrlChange = {
                otaUrlText = it
                WeaponRepository.saveOtaUrl(context, it)
            },
            onCheckNow = {
                otaCheckState = OtaCheckState.Checking
                scope.launch {
                    val res = OtaUpdater.checkForUpdate(otaUrlText)
                    res.onSuccess { rel ->
                        otaCheckState = if (rel == null) {
                            OtaCheckState.UpToDate(AppConfig.VERSION_NAME)
                        } else {
                            OtaCheckState.UpdateAvailable(rel)
                        }
                    }.onFailure { err ->
                        otaCheckState = OtaCheckState.Error(err.message ?: "Không thể kiểm tra OTA.")
                    }
                }
            },
            onDownloadAndInstall = { apkUrl ->
                otaCheckState = OtaCheckState.Downloading(0)
                scope.launch {
                    val res = OtaUpdater.downloadApk(context, apkUrl) { pct ->
                        otaCheckState = OtaCheckState.Downloading(pct)
                    }
                    res.onSuccess { file ->
                        otaCheckState = OtaCheckState.ReadyToInstall(file.absolutePath)
                        if (OtaUpdater.canRequestPackageInstalls(context)) {
                            OtaUpdater.installApk(context, file)
                        } else {
                            OtaUpdater.openInstallPermissionSettings(context)
                        }
                    }.onFailure { err ->
                        otaCheckState = OtaCheckState.Error(err.message ?: "Lỗi tải bản cập nhật.")
                    }
                }
            },
            onInstallReadyApk = { path ->
                if (OtaUpdater.canRequestPackageInstalls(context)) {
                    OtaUpdater.installApk(context, File(path))
                } else {
                    OtaUpdater.openInstallPermissionSettings(context)
                }
            },
            onDismiss = { showOtaDialog = false }
        )
    }
}
